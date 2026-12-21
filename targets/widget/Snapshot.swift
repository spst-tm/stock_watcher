import Foundation

/// アプリ（src/lib/widget/snapshot.ts）が App Group に置く JSON と同じ形。
struct WidgetSnapshot: Codable {
  static let supportedVersion = 1
  static let appGroup = "group.com.spsttm.stockwatcher"
  static let key = "watch-widget"

  var version: Int
  var updatedAt: String
  var reached: Int
  var near: Int
  var total: Int
  var items: [WidgetItem]

  var updatedDate: Date? {
    let f = ISO8601DateFormatter()
    f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
    return f.date(from: updatedAt) ?? ISO8601DateFormatter().date(from: updatedAt)
  }

  /// アプリが書いた最新の内容。まだ一度も開いていない・形が古いときは nil
  static func load() -> WidgetSnapshot? {
    guard
      let json = UserDefaults(suiteName: appGroup)?.string(forKey: key),
      let data = json.data(using: .utf8),
      let snap = try? JSONDecoder().decode(WidgetSnapshot.self, from: data),
      snap.version == supportedVersion
    else { return nil }
    return snap
  }

  /// ウィジェットの一覧（ギャラリー）で見せる見本
  static let preview = WidgetSnapshot(
    version: supportedVersion,
    updatedAt: "2026-12-21T07:00:00.000Z",
    reached: 1,
    near: 1,
    total: 4,
    items: [
      WidgetItem(id: "1", symbol: "7203", name: "トヨタ自動車", market: "JP", price: "¥2,480", change: "−1.24%", direction: "down", status: "reached", nextDip: "1段目 ¥2,500", distance: "到達"),
      WidgetItem(id: "2", symbol: "AAPL", name: "Apple", market: "US", price: "$189.42", change: "−0.48%", direction: "down", status: "near", nextDip: "2段目 $185.00", distance: "あと 2.39%"),
      WidgetItem(id: "3", symbol: "6758", name: "ソニーグループ", market: "JP", price: "¥3,215", change: "+0.82%", direction: "up", status: "far", nextDip: "1段目 ¥2,900", distance: "あと 10.86%"),
      WidgetItem(id: "4", symbol: "NVDA", name: "NVIDIA", market: "US", price: "$142.10", change: "+1.10%", direction: "up", status: "unset", nextDip: nil, distance: nil),
    ]
  )
}

struct WidgetItem: Codable, Identifiable {
  var id: String
  var symbol: String
  var name: String
  var market: String
  var price: String
  var change: String
  /// up / down / flat
  var direction: String
  /// reached / near / far / unset
  var status: String
  var nextDip: String?
  var distance: String?
}
