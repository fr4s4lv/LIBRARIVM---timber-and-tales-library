package com.timberandtales.librarium;

import android.app.KeyguardManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import androidx.annotation.NonNull;
import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.content.ContextCompat;
import androidx.fragment.app.FragmentActivity;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.nio.charset.StandardCharsets;
import java.security.KeyFactory;
import java.security.KeyPairGenerator;
import java.security.KeyStore;
import java.security.PrivateKey;
import java.security.PublicKey;
import java.security.SecureRandom;
import java.security.spec.MGF1ParameterSpec;
import java.security.spec.X509EncodedKeySpec;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.OAEPParameterSpec;
import javax.crypto.spec.PSource;
import javax.crypto.spec.SecretKeySpec;

/**
 * Biometric unlock of the hidden books (fingerprint or face). The key of the vault is encrypted
 * with a key of the Android Keystore that can be used only after the biometric check of the
 * person enrolled now: if fingerprints or faces change, it stops working and the password is
 * needed again (on purpose, as on iPhone). Saving needs no check; unlocking does.
 */
@CapacitorPlugin(name = "VaultBiometry")
public class VaultBiometryPlugin extends Plugin {

    private static final String ALIAS = "librarium.vault.bio";
    private static final String PREFS = "librarium.vault.bio";
    private static final OAEPParameterSpec OAEP = new OAEPParameterSpec(
        "SHA-256",
        "MGF1",
        MGF1ParameterSpec.SHA1,
        PSource.PSpecified.DEFAULT
    );

    private SharedPreferences prefs() {
        return getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    private boolean available() {
        return BiometricManager.from(getContext()).canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_STRONG) ==
        BiometricManager.BIOMETRIC_SUCCESS;
    }

    @PluginMethod
    public void status(PluginCall call) {
        JSObject r = new JSObject();
        boolean a = available();
        r.put("available", a);
        r.put("kind", a ? "biometric" : "none");
        call.resolve(r);
    }

    @PluginMethod
    public void save(PluginCall call) {
        String secret = call.getString("secret");
        if (secret == null) {
            call.reject("missing secret");
            return;
        }
        if (!available()) {
            call.reject("biometry unavailable");
            return;
        }
        try {
            KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
            ks.load(null);
            if (ks.containsAlias(ALIAS)) ks.deleteEntry(ALIAS);
            KeyPairGenerator g = KeyPairGenerator.getInstance(KeyProperties.KEY_ALGORITHM_RSA, "AndroidKeyStore");
            KeyGenParameterSpec.Builder b = new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_DECRYPT | KeyProperties.PURPOSE_ENCRYPT)
                .setKeySize(2048)
                .setDigests(KeyProperties.DIGEST_SHA256, KeyProperties.DIGEST_SHA1)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_RSA_OAEP)
                .setUserAuthenticationRequired(true)
                .setInvalidatedByBiometricEnrollment(true);
            g.initialize(b.build());
            PublicKey hwPub = g.generateKeyPair().getPublic();
            // the public half is used outside the Keystore: encrypting needs no check
            PublicKey pub = KeyFactory.getInstance(hwPub.getAlgorithm()).generatePublic(new X509EncodedKeySpec(hwPub.getEncoded()));

            byte[] aes = new byte[32];
            byte[] iv = new byte[12];
            SecureRandom rnd = new SecureRandom();
            rnd.nextBytes(aes);
            rnd.nextBytes(iv);
            Cipher gcm = Cipher.getInstance("AES/GCM/NoPadding");
            gcm.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(aes, "AES"), new GCMParameterSpec(128, iv));
            byte[] data = gcm.doFinal(secret.getBytes(StandardCharsets.UTF_8));
            Cipher rsa = Cipher.getInstance("RSA/ECB/OAEPWithSHA-256AndMGF1Padding");
            rsa.init(Cipher.ENCRYPT_MODE, pub, OAEP);
            byte[] wrapped = rsa.doFinal(aes);

            prefs()
                .edit()
                .putString("wrapped", b64(wrapped))
                .putString("iv", b64(iv))
                .putString("data", b64(data))
                .apply();
            call.resolve();
        } catch (Exception e) {
            call.reject("keystore error " + e.getMessage());
        }
    }

    @PluginMethod
    public void unlock(PluginCall call) {
        final String reason = call.getString("reason", "Librarium");
        SharedPreferences p = prefs();
        final String wrapped = p.getString("wrapped", null);
        final String iv = p.getString("iv", null);
        final String data = p.getString("data", null);
        if (wrapped == null || iv == null || data == null) {
            call.reject("nothing saved");
            return;
        }
        final Cipher rsa;
        try {
            KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
            ks.load(null);
            PrivateKey key = (PrivateKey) ks.getKey(ALIAS, null);
            if (key == null) {
                call.reject("no key");
                return;
            }
            rsa = Cipher.getInstance("RSA/ECB/OAEPWithSHA-256AndMGF1Padding");
            rsa.init(Cipher.DECRYPT_MODE, key, OAEP);
        } catch (Exception e) {
            // KeyPermanentlyInvalidatedException: fingerprints or faces changed
            call.reject("key invalid " + e.getMessage());
            return;
        }
        final FragmentActivity activity = getActivity();
        activity.runOnUiThread(() -> {
            BiometricPrompt prompt = new BiometricPrompt(
                activity,
                ContextCompat.getMainExecutor(activity),
                new BiometricPrompt.AuthenticationCallback() {
                    @Override
                    public void onAuthenticationSucceeded(@NonNull BiometricPrompt.AuthenticationResult result) {
                        try {
                            Cipher c = result.getCryptoObject().getCipher();
                            byte[] aes = c.doFinal(unb64(wrapped));
                            Cipher gcm = Cipher.getInstance("AES/GCM/NoPadding");
                            gcm.init(Cipher.DECRYPT_MODE, new SecretKeySpec(aes, "AES"), new GCMParameterSpec(128, unb64(iv)));
                            String secret = new String(gcm.doFinal(unb64(data)), StandardCharsets.UTF_8);
                            JSObject r = new JSObject();
                            r.put("secret", secret);
                            call.resolve(r);
                        } catch (Exception e) {
                            call.reject("not unlocked " + e.getMessage());
                        }
                    }

                    @Override
                    public void onAuthenticationError(int code, @NonNull CharSequence message) {
                        call.reject("not unlocked " + message);
                    }
                }
            );
            BiometricPrompt.PromptInfo info = new BiometricPrompt.PromptInfo.Builder()
                .setTitle("Librarium")
                .setSubtitle(reason)
                .setNegativeButtonText(activity.getString(android.R.string.cancel))
                .setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_STRONG)
                .build();
            prompt.authenticate(info, new BiometricPrompt.CryptoObject(rsa));
        });
    }

    /**
     * The owner of the phone: fingerprint, face, or the code/pattern of the lock screen.
     * result: "ok", "failed" (cancelled or wrong), "none" (the phone has no lock).
     */
    @PluginMethod
    public void owner(PluginCall call) {
        String reason = call.getString("reason", "Librarium");
        KeyguardManager km = (KeyguardManager) getContext().getSystemService(Context.KEYGUARD_SERVICE);
        if (km == null || !km.isDeviceSecure()) {
            JSObject r = new JSObject();
            r.put("result", "none");
            call.resolve(r);
            return;
        }
        final FragmentActivity activity = getActivity();
        activity.runOnUiThread(() -> {
            BiometricPrompt prompt = new BiometricPrompt(
                activity,
                ContextCompat.getMainExecutor(activity),
                new BiometricPrompt.AuthenticationCallback() {
                    @Override
                    public void onAuthenticationSucceeded(@NonNull BiometricPrompt.AuthenticationResult result) {
                        JSObject r = new JSObject();
                        r.put("result", "ok");
                        call.resolve(r);
                    }

                    @Override
                    public void onAuthenticationError(int code, @NonNull CharSequence message) {
                        JSObject r = new JSObject();
                        r.put("result", "failed");
                        call.resolve(r);
                    }
                }
            );
            BiometricPrompt.PromptInfo info = new BiometricPrompt.PromptInfo.Builder()
                .setTitle("Librarium")
                .setSubtitle(reason)
                .setAllowedAuthenticators(
                    BiometricManager.Authenticators.BIOMETRIC_WEAK | BiometricManager.Authenticators.DEVICE_CREDENTIAL
                )
                .build();
            prompt.authenticate(info);
        });
    }

    @PluginMethod
    public void remove(PluginCall call) {
        prefs().edit().clear().apply();
        try {
            KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
            ks.load(null);
            if (ks.containsAlias(ALIAS)) ks.deleteEntry(ALIAS);
        } catch (Exception ignored) {}
        call.resolve();
    }

    private static String b64(byte[] b) {
        return Base64.encodeToString(b, Base64.NO_WRAP);
    }

    private static byte[] unb64(String s) {
        return Base64.decode(s, Base64.NO_WRAP);
    }
}
