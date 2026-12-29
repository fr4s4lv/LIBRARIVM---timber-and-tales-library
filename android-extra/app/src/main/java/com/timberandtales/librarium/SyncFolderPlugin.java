package com.timberandtales.librarium;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.UriPermission;
import android.net.Uri;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import androidx.documentfile.provider.DocumentFile;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.UUID;

/**
 * The shared folder of the synchronisation on Android: a folder chosen once with the system
 * picker (on the phone, an SD card, Google Drive, Dropbox… whatever offers folders), kept with
 * a lasting permission. Same calls as on iPhone; paths are relative to the folder ("books/x.epub").
 */
@CapacitorPlugin(name = "SyncFolder")
public class SyncFolderPlugin extends Plugin {

    private static final String PREFS = "librarium.sync.folder";

    private SharedPreferences prefs() {
        return getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    private Uri savedUri() {
        String s = prefs().getString("uri", null);
        return s == null ? null : Uri.parse(s);
    }

    /** the root of the folder, or null when it is not linked (or the permission went) */
    private DocumentFile root() {
        Uri uri = savedUri();
        if (uri == null) return null;
        boolean granted = false;
        for (UriPermission p : getContext().getContentResolver().getPersistedUriPermissions()) {
            if (p.getUri().equals(uri) && p.isReadPermission() && p.isWritePermission()) granted = true;
        }
        if (!granted) return null;
        DocumentFile d = DocumentFile.fromTreeUri(getContext(), uri);
        return d != null && d.exists() ? d : null;
    }

    private static String[] parts(String path) {
        String p = path == null ? "" : path.replaceAll("^/+|/+$", "");
        return p.isEmpty() ? new String[0] : p.split("/+");
    }

    private static DocumentFile child(DocumentFile dir, String name) {
        DocumentFile f = dir.findFile(name);
        return f != null && f.exists() ? f : null;
    }

    /** the item at path, or null */
    private DocumentFile find(DocumentFile root, String path) {
        DocumentFile cur = root;
        for (String part : parts(path)) {
            if (cur == null || !cur.isDirectory()) return null;
            cur = child(cur, part);
        }
        return cur;
    }

    /** the folder holding path, created if missing */
    private DocumentFile parentFor(DocumentFile root, String path) throws Exception {
        String[] ps = parts(path);
        DocumentFile cur = root;
        for (int i = 0; i < ps.length - 1; i++) {
            DocumentFile next = child(cur, ps[i]);
            if (next == null) next = cur.createDirectory(ps[i]);
            if (next == null) throw new Exception("cannot create " + ps[i]);
            cur = next;
        }
        return cur;
    }

    private void writeFrom(DocumentFile root, String path, InputStream in) throws Exception {
        String[] ps = parts(path);
        if (ps.length == 0) throw new Exception("empty path");
        DocumentFile dir = parentFor(root, path);
        String name = ps[ps.length - 1];
        DocumentFile f = child(dir, name);
        if (f == null) f = dir.createFile("application/octet-stream", name);
        if (f == null) throw new Exception("cannot create " + name);
        ContentResolver cr = getContext().getContentResolver();
        try (OutputStream out = cr.openOutputStream(f.getUri(), "wt")) {
            if (out == null) throw new Exception("cannot write " + name);
            byte[] buf = new byte[64 * 1024];
            int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
        }
    }

    private interface Job {
        JSObject run(DocumentFile root) throws Exception;
    }

    private void inFolder(PluginCall call, Job job) {
        DocumentFile r = root();
        if (r == null) {
            call.reject("not linked");
            return;
        }
        try {
            JSObject res = job.run(r);
            call.resolve(res == null ? new JSObject() : res);
        } catch (Exception e) {
            call.reject(e.getMessage() == null ? "folder error" : e.getMessage());
        }
    }

    @PluginMethod
    public void pick(PluginCall call) {
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
        i.addFlags(
            Intent.FLAG_GRANT_READ_URI_PERMISSION |
            Intent.FLAG_GRANT_WRITE_URI_PERMISSION |
            Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION |
            Intent.FLAG_GRANT_PREFIX_URI_PERMISSION
        );
        startActivityForResult(call, i, "picked");
    }

    @ActivityCallback
    private void picked(PluginCall call, ActivityResult result) {
        JSObject r = new JSObject();
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null || result.getData().getData() == null) {
            r.put("cancelled", true);
            call.resolve(r);
            return;
        }
        Uri uri = result.getData().getData();
        ContentResolver cr = getContext().getContentResolver();
        try {
            cr.takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
        } catch (Exception e) {
            call.reject("permission not kept");
            return;
        }
        Uri old = savedUri();
        if (old != null && !old.equals(uri)) {
            try {
                cr.releasePersistableUriPermission(old, Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
            } catch (Exception ignored) {}
        }
        prefs().edit().putString("uri", uri.toString()).apply();
        DocumentFile d = DocumentFile.fromTreeUri(getContext(), uri);
        r.put("name", d != null && d.getName() != null ? d.getName() : "Librarium");
        call.resolve(r);
    }

    @PluginMethod
    public void status(PluginCall call) {
        DocumentFile r = root();
        JSObject o = new JSObject();
        o.put("linked", r != null);
        if (r != null && r.getName() != null) o.put("name", r.getName());
        call.resolve(o);
    }

    @PluginMethod
    public void unlink(PluginCall call) {
        Uri uri = savedUri();
        if (uri != null) {
            try {
                getContext()
                    .getContentResolver()
                    .releasePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
            } catch (Exception ignored) {}
        }
        prefs().edit().remove("uri").apply();
        call.resolve();
    }

    @PluginMethod
    public void list(PluginCall call) {
        final String dir = call.getString("dir", "");
        inFolder(call, root -> {
            JSArray entries = new JSArray();
            DocumentFile d = find(root, dir);
            if (d != null && d.isDirectory()) {
                for (DocumentFile f : d.listFiles()) {
                    String name = f.getName();
                    if (name == null || name.startsWith(".")) continue;
                    JSObject e = new JSObject();
                    e.put("name", name);
                    e.put("size", f.length());
                    e.put("modified", f.lastModified());
                    e.put("dir", f.isDirectory());
                    e.put("local", true);
                    entries.put(e);
                }
            }
            JSObject r = new JSObject();
            r.put("entries", entries);
            return r;
        });
    }

    @PluginMethod
    public void readText(PluginCall call) {
        final String path = call.getString("path", "");
        inFolder(call, root -> {
            JSObject r = new JSObject();
            DocumentFile f = find(root, path);
            if (f == null || f.isDirectory()) {
                r.put("missing", true);
                return r;
            }
            try (InputStream in = getContext().getContentResolver().openInputStream(f.getUri())) {
                if (in == null) {
                    r.put("missing", true);
                    return r;
                }
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                byte[] buf = new byte[64 * 1024];
                int n;
                while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                r.put("text", new String(out.toByteArray(), StandardCharsets.UTF_8));
            }
            return r;
        });
    }

    @PluginMethod
    public void writeText(PluginCall call) {
        final String path = call.getString("path", "");
        final String text = call.getString("text", "");
        inFolder(call, root -> {
            writeFrom(root, path, new java.io.ByteArrayInputStream(text.getBytes(StandardCharsets.UTF_8)));
            return null;
        });
    }

    /** copies the file into the app's cache: the page reads it from there, then discards it */
    @PluginMethod
    public void readFile(PluginCall call) {
        final String path = call.getString("path", "");
        inFolder(call, root -> {
            JSObject r = new JSObject();
            DocumentFile f = find(root, path);
            if (f == null || f.isDirectory()) {
                r.put("missing", true);
                return r;
            }
            File dir = new File(getContext().getCacheDir(), "sync-read");
            //noinspection ResultOfMethodCallIgnored
            dir.mkdirs();
            File out = new File(dir, UUID.randomUUID().toString() + "-" + f.getName());
            try (InputStream in = getContext().getContentResolver().openInputStream(f.getUri()); OutputStream o = new FileOutputStream(out)) {
                if (in == null) {
                    r.put("missing", true);
                    return r;
                }
                byte[] buf = new byte[64 * 1024];
                int n;
                while ((n = in.read(buf)) > 0) o.write(buf, 0, n);
            }
            r.put("path", out.getAbsolutePath());
            return r;
        });
    }

    @PluginMethod
    public void discard(PluginCall call) {
        String path = call.getString("path", "");
        File f = new File(path);
        File cache = getContext().getCacheDir();
        try {
            if (f.getCanonicalPath().startsWith(cache.getCanonicalPath())) {
                //noinspection ResultOfMethodCallIgnored
                f.delete();
            }
        } catch (Exception ignored) {}
        call.resolve();
    }

    private File pieces(String token) {
        File dir = new File(getContext().getCacheDir(), "sync-write");
        //noinspection ResultOfMethodCallIgnored
        dir.mkdirs();
        return new File(dir, token.replaceAll("[^A-Za-z0-9-]", ""));
    }

    @PluginMethod
    public void writeBegin(PluginCall call) {
        String token = UUID.randomUUID().toString();
        try {
            //noinspection ResultOfMethodCallIgnored
            pieces(token).createNewFile();
        } catch (Exception e) {
            call.reject("cannot write");
            return;
        }
        JSObject r = new JSObject();
        r.put("token", token);
        call.resolve(r);
    }

    @PluginMethod
    public void writeChunk(PluginCall call) {
        String token = call.getString("token", "");
        String data = call.getString("data", "");
        try (OutputStream out = new FileOutputStream(pieces(token), true)) {
            out.write(Base64.decode(data, Base64.DEFAULT));
            call.resolve();
        } catch (Exception e) {
            call.reject("cannot write");
        }
    }

    @PluginMethod
    public void writeEnd(PluginCall call) {
        final String token = call.getString("token", "");
        final String path = call.getString("path", "");
        final File tmp = pieces(token);
        inFolder(call, root -> {
            try (InputStream in = new FileInputStream(tmp)) {
                writeFrom(root, path, in);
            } finally {
                //noinspection ResultOfMethodCallIgnored
                tmp.delete();
            }
            return null;
        });
    }

    @PluginMethod
    public void remove(PluginCall call) {
        final String path = call.getString("path", "");
        inFolder(call, root -> {
            DocumentFile f = find(root, path);
            if (f != null) f.delete();
            return null;
        });
    }
}
