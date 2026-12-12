import UIKit
import WebKit
import Capacitor

/// Custom Capacitor WebView controller tailored for iPhone and iPad.
/// Handles safe areas via web `env(safe-area-inset-*)`, enables swipe navigation,
/// and forwards iPad Split View / Slide Over size-class & rotation transitions to React.
final class EtukasBridgeViewController: CAPBridgeViewController {

    override var preferredStatusBarStyle: UIStatusBarStyle {
        return .lightContent
    }

    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        webView?.allowsBackForwardNavigationGestures = true
        webView?.scrollView.contentInsetAdjustmentBehavior = .never
        notifyWebViewport(for: view.bounds.size)
    }

    override func viewWillTransition(to size: CGSize, with coordinator: UIViewControllerTransitionCoordinator) {
        super.viewWillTransition(to: size, with: coordinator)
        coordinator.animate(alongsideTransition: nil) { [weak self] _ in
            self?.notifyWebViewport(for: size)
        }
    }

    override func traitCollectionDidChange(_ previousTraitCollection: UITraitCollection?) {
        super.traitCollectionDidChange(previousTraitCollection)
        if previousTraitCollection?.horizontalSizeClass != traitCollection.horizontalSizeClass ||
            previousTraitCollection?.verticalSizeClass != traitCollection.verticalSizeClass {
            notifyWebViewport(for: view.bounds.size)
        }
    }

    func notifyWebViewport(for size: CGSize? = nil) {
        let targetSize = size ?? view.bounds.size
        let idiom: String
        switch traitCollection.userInterfaceIdiom {
        case .pad:
            idiom = "ipad"
        case .phone:
            idiom = "iphone"
        default:
            idiom = "other"
        }

        let sizeClass = traitCollection.horizontalSizeClass == .regular ? "regular" : "compact"
        let width = Int(targetSize.width.rounded())
        let height = Int(targetSize.height.rounded())

        let js = """
        window.dispatchEvent(new CustomEvent('etukas-native-viewport-change', {
          detail: { idiom: '\(idiom)', horizontalSizeClass: '\(sizeClass)', width: \(width), height: \(height) }
        }));
        """
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript(js, completionHandler: nil)
        }
    }
}

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        window?.rootViewController = EtukasBridgeViewController()
        window?.makeKeyAndVisible()

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }

    func windowScene(
        _ windowScene: UIWindowScene,
        didUpdate previousCoordinateSpace: UICoordinateSpace,
        interfaceOrientation previousInterfaceOrientation: UIInterfaceOrientation,
        traitCollection previousTraitCollection: UITraitCollection
    ) {
        if let bridgeVC = window?.rootViewController as? EtukasBridgeViewController {
            bridgeVC.notifyWebViewport(for: windowScene.coordinateSpace.bounds.size)
        }
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}
