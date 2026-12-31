import UIKit
import Capacitor
import AVFoundation
import LocalAuthentication
import Security
import UniformTypeIdentifiers

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        window?.rootViewController = TimberViewController()
        window?.makeKeyAndVisible()

        // Opened with "Open in Librarium" while the app was closed.
        for ctx in connectionOptions.urlContexts where ctx.url.isFileURL {
            IncomingFiles.receive(ctx.url)
        }
        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        // Files shared to Librarium ("Open in", "Copy to", the share sheet, Files, Mail…).
        let files = URLContexts.filter { $0.url.isFileURL }
        for ctx in files { IncomingFiles.receive(ctx.url) }
        let others = URLContexts.subtracting(files)
        if !others.isEmpty { SceneDelegateProxy.shared.scene(scene, openURLContexts: others) }
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}

/// The web view of the app, with the plugin of the native voices added.
class TimberViewController: CAPBridgeViewController {
    /// the bookcase on the whole screen: the status bar (time, battery) goes away too
    nonisolated(unsafe) static var statusBarHidden = false

    override var prefersStatusBarHidden: Bool { Self.statusBarHidden }
    override var preferredStatusBarUpdateAnimation: UIStatusBarAnimation { .slide }

    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(VoicePlugin())
        bridge?.registerPluginInstance(VaultBiometryPlugin())
        bridge?.registerPluginInstance(SyncFolderPlugin())
        bridge?.registerPluginInstance(IncomingFilesPlugin())
        bridge?.registerPluginInstance(ScreenChromePlugin())
    }
}

/// Shows or hides the status bar (the bookcase on the whole screen).
@objc(ScreenChromePlugin)
public class ScreenChromePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "ScreenChromePlugin"
    public let jsName = "ScreenChrome"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "setStatusBarHidden", returnType: CAPPluginReturnPromise)
    ]

    @objc func setStatusBarHidden(_ call: CAPPluginCall) {
        let hidden = call.getBool("hidden") ?? false
        DispatchQueue.main.async {
            TimberViewController.statusBarHidden = hidden
            UIView.animate(withDuration: 0.3) {
                self.bridge?.viewController?.setNeedsStatusBarAppearanceUpdate()
            }
            call.resolve()
        }
    }
}

/// Reads aloud with the voices installed on the phone (AVSpeechSynthesizer), including the
/// enhanced and premium ones, which the web speech engine of the web view does not list correctly.
@objc(VoicePlugin)
public class VoicePlugin: CAPPlugin, CAPBridgedPlugin, AVSpeechSynthesizerDelegate {
    public let identifier = "VoicePlugin"
    public let jsName = "Voice"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "voices", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "speak", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stop", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "pause", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "resume", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "isSpeaking", returnType: CAPPluginReturnPromise)
    ]

    // Capacitor 8 marks plugins as Sendable, while AVSpeechSynthesizer is not: these two are used
    // only on the main thread (every call goes through DispatchQueue.main and the delegate is called
    // there too), so they are safe; `nonisolated(unsafe)` tells the compiler so.
    nonisolated(unsafe) private let synth = AVSpeechSynthesizer()
    nonisolated(unsafe) private var ids: [AVSpeechUtterance: Int] = [:]

    override public func load() {
        synth.delegate = self
    }

    @objc func voices(_ call: CAPPluginCall) {
        var list: [[String: Any]] = []
        for v in AVSpeechSynthesisVoice.speechVoices() {
            var gender = 0
            if #available(iOS 17.0, *) {
                gender = v.gender.rawValue
            }
            list.append([
                "id": v.identifier,
                "name": v.name,
                "lang": v.language,
                "quality": v.quality.rawValue,
                "gender": gender
            ])
        }
        call.resolve(["voices": list])
    }

    @objc func speak(_ call: CAPPluginCall) {
        let text = call.getString("text") ?? ""
        let id = call.getInt("id") ?? 0
        let voiceId = call.getString("voice")
        let lang = call.getString("lang")
        let rate = call.getDouble("rate") ?? Double(AVSpeechUtteranceDefaultSpeechRate)
        let pitch = call.getDouble("pitch") ?? 1.0
        DispatchQueue.main.async {
            let utterance = AVSpeechUtterance(string: text)
            if let voiceId = voiceId, let voice = AVSpeechSynthesisVoice(identifier: voiceId) {
                utterance.voice = voice
            } else if let lang = lang {
                utterance.voice = AVSpeechSynthesisVoice(language: lang)
            }
            utterance.rate = Float(rate)
            utterance.pitchMultiplier = Float(pitch)
            utterance.volume = 1.0
            // speech must be heard even with the silent switch on
            let session = AVAudioSession.sharedInstance()
            try? session.setCategory(.playback, mode: .spokenAudio)
            try? session.setActive(true)
            self.ids[utterance] = id
            self.synth.speak(utterance)
            call.resolve()
        }
    }

    @objc func stop(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.synth.stopSpeaking(at: .immediate)
            call.resolve()
        }
    }

    @objc func pause(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.synth.pauseSpeaking(at: .immediate)
            call.resolve()
        }
    }

    @objc func resume(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.synth.continueSpeaking()
            call.resolve()
        }
    }

    @objc func isSpeaking(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            call.resolve(["speaking": self.synth.isSpeaking && !self.synth.isPaused])
        }
    }

    public func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didStart utterance: AVSpeechUtterance) {
        if let id = ids[utterance] {
            notifyListeners("start", data: ["id": id])
        }
    }

    public func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance) {
        if let id = ids.removeValue(forKey: utterance) {
            notifyListeners("end", data: ["id": id, "cancelled": false])
        }
    }

    public func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didCancel utterance: AVSpeechUtterance) {
        if let id = ids.removeValue(forKey: utterance) {
            notifyListeners("end", data: ["id": id, "cancelled": true])
        }
    }
}


/// Face ID for the hidden books: keeps their key in the Keychain, readable only after Face ID
/// (or Touch ID) of the person enrolled now. If the enrolled faces change, the key becomes
/// unreadable and the password is needed again: that is on purpose (.biometryCurrentSet).
@objc(VaultBiometryPlugin)
public class VaultBiometryPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "VaultBiometryPlugin"
    public let jsName = "VaultBiometry"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "save", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "unlock", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "remove", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "owner", returnType: CAPPluginReturnPromise)
    ]

    private let service = "app.librarium.hidden-books"
    private let account = "vault-key"

    @objc func status(_ call: CAPPluginCall) {
        let context = LAContext()
        var error: NSError?
        let ok = context.canEvaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, error: &error)
        var kind = "none"
        if ok {
            switch context.biometryType {
            case .faceID: kind = "faceID"
            case .touchID: kind = "touchID"
            default:
                if #available(iOS 17.0, *), context.biometryType == .opticID { kind = "opticID" }
            }
        }
        call.resolve(["available": ok, "kind": kind])
    }

    private func baseQuery() -> [String: Any] {
        return [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account
        ]
    }

    @objc func save(_ call: CAPPluginCall) {
        guard let secret = call.getString("secret"), let data = secret.data(using: .utf8) else {
            call.reject("missing secret")
            return
        }
        var acError: Unmanaged<CFError>?
        guard let access = SecAccessControlCreateWithFlags(
            nil,
            kSecAttrAccessibleWhenPasscodeSetThisDeviceOnly,
            .biometryCurrentSet,
            &acError
        ) else {
            call.reject("access control unavailable")
            return
        }
        SecItemDelete(baseQuery() as CFDictionary)
        var query = baseQuery()
        query[kSecValueData as String] = data
        query[kSecAttrAccessControl as String] = access
        let status = SecItemAdd(query as CFDictionary, nil)
        if status == errSecSuccess {
            call.resolve()
        } else {
            call.reject("keychain error \(status)")
        }
    }

    /// The owner of the device: Face ID / Touch ID, or the device code.
    /// result: "ok", "failed" (cancelled or wrong), "none" (the device has no code).
    @objc func owner(_ call: CAPPluginCall) {
        let reason = call.getString("reason") ?? "Librarium"
        let context = LAContext()
        var error: NSError?
        guard context.canEvaluatePolicy(.deviceOwnerAuthentication, error: &error) else {
            let noCode = (error as? LAError)?.code == .passcodeNotSet
            call.resolve(["result": noCode ? "none" : "failed"])
            return
        }
        context.evaluatePolicy(.deviceOwnerAuthentication, localizedReason: reason) { ok, _ in
            call.resolve(["result": ok ? "ok" : "failed"])
        }
    }

    @objc func unlock(_ call: CAPPluginCall) {
        let reason = call.getString("reason") ?? "Librarium"
        let service = self.service
        let account = self.account
        // reading the item shows Face ID; done off the main thread, as the Keychain waits for it.
        // Only plain values cross into the closure (Swift concurrency checks).
        DispatchQueue.global(qos: .userInitiated).async {
            let context = LAContext()
            context.localizedReason = reason
            let query: [String: Any] = [
                kSecClass as String: kSecClassGenericPassword,
                kSecAttrService as String: service,
                kSecAttrAccount as String: account,
                kSecReturnData as String: true,
                kSecMatchLimit as String: kSecMatchLimitOne,
                kSecUseAuthenticationContext as String: context
            ]
            var item: CFTypeRef?
            let status = SecItemCopyMatching(query as CFDictionary, &item)
            if status == errSecSuccess, let data = item as? Data, let secret = String(data: data, encoding: .utf8) {
                call.resolve(["secret": secret])
            } else {
                call.reject("not unlocked \(status)")
            }
        }
    }

    @objc func remove(_ call: CAPPluginCall) {
        SecItemDelete(baseQuery() as CFDictionary)
        call.resolve()
    }
}


/// The shared folder of the synchronisation: a folder the person chooses in Files (iCloud Drive,
/// Google Drive, OneDrive, Mega, Dropbox… any service that appears in Files). The app keeps a
/// bookmark to it and reads and writes it through NSFileCoordinator, as the cloud apps expect.
/// The cloud apps move the files between the devices: no account of the app is involved.
@objc(SyncFolderPlugin)
public class SyncFolderPlugin: CAPPlugin, CAPBridgedPlugin, UIDocumentPickerDelegate {
    public let identifier = "SyncFolderPlugin"
    public let jsName = "SyncFolder"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "pick", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "unlink", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "list", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "readText", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "writeText", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "readFile", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "discard", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "writeBegin", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "writeChunk", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "writeEnd", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "remove", returnType: CAPPluginReturnPromise)
    ]

    private static let bookmarkKey = "librarium.sync.folderBookmark"
    // only touched on the main thread (picker) — see the note on VoicePlugin
    nonisolated(unsafe) private var pickCall: CAPPluginCall?

    // ---- the folder

    private static func folderURL() -> URL? {
        guard let data = UserDefaults.standard.data(forKey: bookmarkKey) else { return nil }
        var stale = false
        guard let url = try? URL(resolvingBookmarkData: data, options: [], relativeTo: nil, bookmarkDataIsStale: &stale) else {
            return nil
        }
        if stale {
            let ok = url.startAccessingSecurityScopedResource()
            if let fresh = try? url.bookmarkData(options: [], includingResourceValuesForKeys: nil, relativeTo: nil) {
                UserDefaults.standard.set(fresh, forKey: bookmarkKey)
            }
            if ok { url.stopAccessingSecurityScopedResource() }
        }
        return url
    }

    /// Runs `body` with access to the folder, off the main thread; resolves or rejects the call.
    private static func inFolder(_ call: CAPPluginCall, _ body: @escaping @Sendable (URL) throws -> [String: Any]?) {
        DispatchQueue.global(qos: .utility).async {
            guard let root = folderURL() else {
                call.reject("no folder")
                return
            }
            let ok = root.startAccessingSecurityScopedResource()
            defer { if ok { root.stopAccessingSecurityScopedResource() } }
            do {
                if let result = try body(root) { call.resolve(result) } else { call.resolve() }
            } catch {
                call.reject(error.localizedDescription)
            }
        }
    }

    private static func item(_ root: URL, _ path: String) -> URL {
        var url = root
        for part in path.split(separator: "/") where part != ".." && part != "." {
            url.appendPathComponent(String(part))
        }
        return url
    }

    private static func coordinatedRead(_ url: URL, _ body: (URL) throws -> Void) throws {
        // a file still in the cloud: ask for it (iCloud); the coordinated read waits for it
        try? FileManager.default.startDownloadingUbiquitousItem(at: url)
        var coordError: NSError?
        var bodyError: Error?
        NSFileCoordinator().coordinate(readingItemAt: url, options: [], error: &coordError) { u in
            do { try body(u) } catch { bodyError = error }
        }
        if let e = coordError ?? bodyError { throw e }
    }

    private static func coordinatedWrite(_ url: URL, deleting: Bool = false, _ body: (URL) throws -> Void) throws {
        try FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
        var coordError: NSError?
        var bodyError: Error?
        NSFileCoordinator().coordinate(writingItemAt: url, options: deleting ? .forDeleting : .forReplacing, error: &coordError) { u in
            do { try body(u) } catch { bodyError = error }
        }
        if let e = coordError ?? bodyError { throw e }
    }

    // ---- choosing the folder

    @objc func pick(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.pickCall = call
            let picker = UIDocumentPickerViewController(forOpeningContentTypes: [.folder])
            picker.delegate = self
            picker.allowsMultipleSelection = false
            self.bridge?.viewController?.present(picker, animated: true)
        }
    }

    public func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
        guard let call = pickCall else { return }
        pickCall = nil
        guard let url = urls.first else {
            call.resolve(["cancelled": true])
            return
        }
        let ok = url.startAccessingSecurityScopedResource()
        defer { if ok { url.stopAccessingSecurityScopedResource() } }
        do {
            let data = try url.bookmarkData(options: [], includingResourceValuesForKeys: nil, relativeTo: nil)
            UserDefaults.standard.set(data, forKey: SyncFolderPlugin.bookmarkKey)
            call.resolve(["name": url.lastPathComponent])
        } catch {
            call.reject("bookmark: \(error.localizedDescription)")
        }
    }

    public func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
        pickCall?.resolve(["cancelled": true])
        pickCall = nil
    }

    @objc func status(_ call: CAPPluginCall) {
        if let url = SyncFolderPlugin.folderURL() {
            call.resolve(["linked": true, "name": url.lastPathComponent])
        } else {
            call.resolve(["linked": false])
        }
    }

    @objc func unlink(_ call: CAPPluginCall) {
        UserDefaults.standard.removeObject(forKey: SyncFolderPlugin.bookmarkKey)
        call.resolve()
    }

    // ---- reading and writing

    @objc func list(_ call: CAPPluginCall) {
        let dir = call.getString("dir") ?? ""
        SyncFolderPlugin.inFolder(call) { root in
            let url = SyncFolderPlugin.item(root, dir)
            let keys: [URLResourceKey] = [.fileSizeKey, .contentModificationDateKey, .isDirectoryKey]
            let found = (try? FileManager.default.contentsOfDirectory(at: url, includingPropertiesForKeys: keys)) ?? []
            var entries: [[String: Any]] = []
            for f in found {
                var name = f.lastPathComponent
                var local = true
                // iCloud keeps files not yet downloaded as ".name.icloud"
                if name.hasPrefix("."), name.hasSuffix(".icloud") {
                    name = String(name.dropFirst().dropLast(7))
                    local = false
                } else if name.hasPrefix(".") {
                    continue
                }
                let v = try? f.resourceValues(forKeys: Set(keys))
                entries.append([
                    "name": name,
                    "size": v?.fileSize ?? 0,
                    "modified": (v?.contentModificationDate?.timeIntervalSince1970 ?? 0) * 1000,
                    "dir": v?.isDirectory ?? false,
                    "local": local
                ])
            }
            return ["entries": entries]
        }
    }

    @objc func readText(_ call: CAPPluginCall) {
        let path = call.getString("path") ?? ""
        SyncFolderPlugin.inFolder(call) { root in
            let url = SyncFolderPlugin.item(root, path)
            var text: String?
            try SyncFolderPlugin.coordinatedRead(url) { u in
                if FileManager.default.fileExists(atPath: u.path) {
                    text = try String(contentsOf: u, encoding: .utf8)
                }
            }
            if let text = text { return ["text": text] }
            return ["missing": true]
        }
    }

    @objc func writeText(_ call: CAPPluginCall) {
        let path = call.getString("path") ?? ""
        let text = call.getString("text") ?? ""
        SyncFolderPlugin.inFolder(call) { root in
            let url = SyncFolderPlugin.item(root, path)
            try SyncFolderPlugin.coordinatedWrite(url) { u in
                try Data(text.utf8).write(to: u, options: .atomic)
            }
            return nil
        }
    }

    private static var tempDir: URL {
        let dir = FileManager.default.temporaryDirectory.appendingPathComponent("librarium-sync", isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        return dir
    }

    /// Copies a file of the folder to a temporary file the web view can fetch.
    @objc func readFile(_ call: CAPPluginCall) {
        let path = call.getString("path") ?? ""
        SyncFolderPlugin.inFolder(call) { root in
            let url = SyncFolderPlugin.item(root, path)
            let tmp = SyncFolderPlugin.tempDir.appendingPathComponent(UUID().uuidString)
            var found = false
            try SyncFolderPlugin.coordinatedRead(url) { u in
                if FileManager.default.fileExists(atPath: u.path) {
                    try FileManager.default.copyItem(at: u, to: tmp)
                    found = true
                }
            }
            if !found { return ["missing": true] }
            return ["path": tmp.path]
        }
    }

    @objc func discard(_ call: CAPPluginCall) {
        if let path = call.getString("path"), path.hasPrefix(SyncFolderPlugin.tempDir.path) {
            try? FileManager.default.removeItem(atPath: path)
        }
        call.resolve()
    }

    /// Big files arrive from the web view in pieces: collected in a temporary file, then moved.
    @objc func writeBegin(_ call: CAPPluginCall) {
        let token = UUID().uuidString
        FileManager.default.createFile(atPath: SyncFolderPlugin.tempDir.appendingPathComponent(token).path, contents: nil)
        call.resolve(["token": token])
    }

    @objc func writeChunk(_ call: CAPPluginCall) {
        guard let token = call.getString("token"), let b64 = call.getString("data"),
              let data = Data(base64Encoded: b64) else {
            call.reject("bad chunk")
            return
        }
        let url = SyncFolderPlugin.tempDir.appendingPathComponent(token)
        DispatchQueue.global(qos: .utility).async {
            do {
                let handle = try FileHandle(forWritingTo: url)
                _ = try handle.seekToEnd()
                try handle.write(contentsOf: data)
                try handle.close()
                call.resolve()
            } catch {
                call.reject(error.localizedDescription)
            }
        }
    }

    @objc func writeEnd(_ call: CAPPluginCall) {
        let token = call.getString("token") ?? ""
        let path = call.getString("path") ?? ""
        let tmp = SyncFolderPlugin.tempDir.appendingPathComponent(token)
        SyncFolderPlugin.inFolder(call) { root in
            defer { try? FileManager.default.removeItem(at: tmp) }
            let url = SyncFolderPlugin.item(root, path)
            try SyncFolderPlugin.coordinatedWrite(url) { u in
                if FileManager.default.fileExists(atPath: u.path) { try FileManager.default.removeItem(at: u) }
                try FileManager.default.copyItem(at: tmp, to: u)
            }
            return nil
        }
    }

    @objc func remove(_ call: CAPPluginCall) {
        let path = call.getString("path") ?? ""
        SyncFolderPlugin.inFolder(call) { root in
            let url = SyncFolderPlugin.item(root, path)
            if FileManager.default.fileExists(atPath: url.path) {
                try SyncFolderPlugin.coordinatedWrite(url, deleting: true) { u in
                    try FileManager.default.removeItem(at: u)
                }
            }
            return nil
        }
    }
}


/// Files that other apps hand to Librarium. Each one is copied at once into a private temporary
/// folder (the original may vanish, or be readable only for a moment) and kept in a queue until the
/// web view takes it: the app may still be starting when the file arrives.
enum IncomingFiles {
    nonisolated(unsafe) static var pending: [[String: String]] = []

    static var dir: URL {
        let d = FileManager.default.temporaryDirectory.appendingPathComponent("librarium-incoming", isDirectory: true)
        try? FileManager.default.createDirectory(at: d, withIntermediateDirectories: true)
        return d
    }

    static func receive(_ url: URL, notify: Bool = true) {
        let scoped = url.startAccessingSecurityScopedResource()
        defer { if scoped { url.stopAccessingSecurityScopedResource() } }
        let name = url.lastPathComponent
        let folder = dir.appendingPathComponent(UUID().uuidString, isDirectory: true)
        // A plain name for the copy: the web view reads it by URL, and accents or spaces could get in the way.
        let dest = folder.appendingPathComponent("file")
        do {
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            var copyError: Error?
            var coordError: NSError?
            NSFileCoordinator().coordinate(readingItemAt: url, options: [.withoutChanges], error: &coordError) { u in
                do { try FileManager.default.copyItem(at: u, to: dest) } catch { copyError = error }
            }
            if let e = coordError ?? copyError { throw e }
        } catch {
            NSLog("Librarium: cannot receive \(name): \(error)")
            return
        }
        // "Copy to" leaves a copy in Documents/Inbox: it is ours, and no longer needed.
        if url.path.contains("/Documents/Inbox/") { try? FileManager.default.removeItem(at: url) }
        pending.append(["name": name, "path": dest.path])
        if notify { IncomingFilesPlugin.current?.notifyListeners("files", data: [:]) }
    }
}

@objc(IncomingFilesPlugin)
public class IncomingFilesPlugin: CAPPlugin, CAPBridgedPlugin, UIDocumentPickerDelegate {
    public let identifier = "IncomingFilesPlugin"
    public let jsName = "IncomingFiles"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "take", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "discard", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "pick", returnType: CAPPluginReturnPromise)
    ]

    private var pickCall: CAPPluginCall?

    nonisolated(unsafe) static weak var current: IncomingFilesPlugin?

    override public func load() {
        IncomingFilesPlugin.current = self
    }

    /// The files received so far, removed from the queue.
    @objc func take(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let files = IncomingFiles.pending
            IncomingFiles.pending = []
            call.resolve(["files": files])
        }
    }

    /// "Importa libri": the Files picker alone (no photo library, no camera). The chosen files are
    /// copied by the system first — iCloud ones downloaded whole — and then join the queue above,
    /// so they are imported like the files sent from other apps.
    @objc func pick(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.pickCall = call
            let picker = UIDocumentPickerViewController(forOpeningContentTypes: [.item], asCopy: true)
            picker.delegate = self
            picker.allowsMultipleSelection = true
            self.bridge?.viewController?.present(picker, animated: true)
        }
    }

    public func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
        for url in urls {
            IncomingFiles.receive(url, notify: false)
            // the picker's own copy: ours, no longer needed
            try? FileManager.default.removeItem(at: url)
        }
        pickCall?.resolve(["count": urls.count])
        pickCall = nil
        if !urls.isEmpty { notifyListeners("files", data: [:]) }
    }

    public func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
        pickCall?.resolve(["count": 0])
        pickCall = nil
    }

    /// Deletes a received file once it has been imported.
    @objc func discard(_ call: CAPPluginCall) {
        if let path = call.getString("path"), path.hasPrefix(IncomingFiles.dir.path) {
            try? FileManager.default.removeItem(at: URL(fileURLWithPath: path).deletingLastPathComponent())
        }
        call.resolve()
    }
}
