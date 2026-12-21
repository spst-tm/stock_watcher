import SwiftUI
import WidgetKit

// MARK: - タイムライン

struct WatchEntry: TimelineEntry {
  let date: Date
  /// nil = アプリをまだ開いていない
  let snapshot: WidgetSnapshot?
}

struct WatchProvider: TimelineProvider {
  func placeholder(in context: Context) -> WatchEntry {
    WatchEntry(date: .now, snapshot: .preview)
  }

  func getSnapshot(in context: Context, completion: @escaping (WatchEntry) -> Void) {
    completion(WatchEntry(date: .now, snapshot: context.isPreview ? (WidgetSnapshot.load() ?? .preview) : WidgetSnapshot.load()))
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<WatchEntry>) -> Void) {
    // 中身はアプリが書き出したとき（reloadWidget）に変わる。「◯分前」の表示のため1時間ごとにも描き直す
    let entry = WatchEntry(date: .now, snapshot: WidgetSnapshot.load())
    completion(Timeline(entries: [entry], policy: .after(.now.addingTimeInterval(60 * 60))))
  }
}

struct WatchWidget: Widget {
  let kind = "WatchWidget"

  var body: some WidgetConfiguration {
    StaticConfiguration(kind: kind, provider: WatchProvider()) { entry in
      WatchWidgetView(entry: entry)
        .environment(\.colorScheme, .dark)
        .containerBackground(for: .widget) { Spica.Colors.bg100 }
    }
    .configurationDisplayName("ウォッチ")
    .description("押し目の近い銘柄から順に見られます。")
    .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
  }
}

// MARK: - 見た目（SPICA: ダーク、白黒＋スピカブルー。到達=primary、接近=warning、上昇=success、下落=danger）

private enum Style {
  static func statusColor(_ status: String) -> Color {
    switch status {
    case "reached": return Spica.Colors.primary
    case "near": return Spica.Colors.warning
    default: return Spica.Colors.fgMuted
    }
  }

  static func changeColor(_ direction: String) -> Color {
    switch direction {
    case "up": return Spica.Colors.success
    case "down": return Spica.Colors.danger
    default: return Spica.Colors.fgMuted
    }
  }

  /// 数字は桁をそろえる（SPICA: 数字は tabular）
  static let number = Spica.Typography.bodySm.monospacedDigit()
  static let numberSmall = Spica.Typography.caption.monospacedDigit()
}

struct WatchWidgetView: View {
  @Environment(\.widgetFamily) private var family
  let entry: WatchEntry

  var body: some View {
    if let snap = entry.snapshot {
      switch family {
      case .systemSmall: SmallView(snap: snap)
      case .systemLarge: ListView(snap: snap, rows: 6)
      default: ListView(snap: snap, rows: 3)
      }
    } else {
      EmptyView_()
    }
  }
}

/// 小: いちばん大事な数字（買い場の近くにある銘柄の数）と、いちばん近い1銘柄
private struct SmallView: View {
  let snap: WidgetSnapshot

  var body: some View {
    VStack(alignment: .leading, spacing: Spica.Space.s1) {
      Text("買い場の近く")
        .font(Spica.Typography.caption)
        .foregroundStyle(Spica.Colors.fgMuted)
      Text("\(snap.reached + snap.near)")
        .font(Spica.Typography.headline.monospacedDigit())
        .foregroundStyle(Spica.Colors.fg)
        .contentTransition(.numericText())
      HStack(spacing: Spica.Space.s1) {
        Text("到達 \(snap.reached)").foregroundStyle(Spica.Colors.primary)
        Text("接近 \(snap.near)").foregroundStyle(Spica.Colors.warning)
      }
      .font(Style.numberSmall)
      Spacer(minLength: 0)
      if let top = snap.items.first {
        VStack(alignment: .leading, spacing: 0) {
          Text(top.name).font(Spica.Typography.caption).foregroundStyle(Spica.Colors.fg).lineLimit(1)
          Text(top.distance ?? top.price).font(Style.numberSmall).foregroundStyle(Style.statusColor(top.status))
        }
      }
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    .widgetURL(URL(string: "stockwatcher://"))
  }
}

/// 中・大: 押し目の近い順の一覧
private struct ListView: View {
  let snap: WidgetSnapshot
  let rows: Int

  var body: some View {
    VStack(alignment: .leading, spacing: Spica.Space.s2) {
      HStack(alignment: .firstTextBaseline) {
        Text("ウォッチ").font(Spica.Typography.label).foregroundStyle(Spica.Colors.fg)
        Text("到達 \(snap.reached)").font(Style.numberSmall).foregroundStyle(Spica.Colors.primary)
        Text("接近 \(snap.near)").font(Style.numberSmall).foregroundStyle(Spica.Colors.warning)
        Spacer(minLength: 0)
        UpdatedText(snap: snap)
      }
      if snap.items.isEmpty {
        Spacer(minLength: 0)
        Text("ウォッチ中の銘柄はまだありません")
          .font(Spica.Typography.bodySm)
          .foregroundStyle(Spica.Colors.fgMuted)
        Spacer(minLength: 0)
      } else {
        VStack(spacing: 0) {
          ForEach(Array(snap.items.prefix(rows).enumerated()), id: \.element.id) { index, item in
            if index > 0 { Rectangle().fill(Spica.Colors.line).frame(height: 1) }
            Link(destination: URL(string: "stockwatcher://watch/\(item.id)")!) {
              Row(item: item)
            }
          }
        }
        Spacer(minLength: 0)
      }
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
  }
}

private struct Row: View {
  let item: WidgetItem

  var body: some View {
    HStack(spacing: Spica.Space.s2) {
      // 押し目の状態は色だけで伝えない（右側に「到達」「あと◯%」の文字も出す）
      Circle()
        .fill(Style.statusColor(item.status))
        .frame(width: Spica.Space.s2, height: Spica.Space.s2)
        .opacity(item.status == "far" || item.status == "unset" ? 0.4 : 1)
      VStack(alignment: .leading, spacing: 0) {
        Text(item.name).font(Spica.Typography.label).foregroundStyle(Spica.Colors.fg).lineLimit(1)
        Text(item.nextDip ?? "押し目は未設定").font(Style.numberSmall).foregroundStyle(Spica.Colors.fgMuted).lineLimit(1)
      }
      Spacer(minLength: Spica.Space.s1)
      VStack(alignment: .trailing, spacing: 0) {
        HStack(spacing: Spica.Space.s1) {
          Text(item.price).font(Style.number).foregroundStyle(Spica.Colors.fg)
          Text(item.change).font(Style.numberSmall).foregroundStyle(Style.changeColor(item.direction))
        }
        if let distance = item.distance {
          Text(distance).font(Style.numberSmall).foregroundStyle(Style.statusColor(item.status))
        }
      }
      .lineLimit(1)
    }
    .padding(.vertical, Spica.Space.s1)
  }
}

private struct UpdatedText: View {
  let snap: WidgetSnapshot

  var body: some View {
    if let date = snap.updatedDate {
      Text(date, style: .relative)
        .font(Style.numberSmall)
        .foregroundStyle(Spica.Colors.fgMuted)
        .lineLimit(1)
    }
  }
}

/// アプリをまだ開いていないとき
private struct EmptyView_: View {
  var body: some View {
    VStack(alignment: .leading, spacing: Spica.Space.s1) {
      Text("ウォッチ").font(Spica.Typography.label).foregroundStyle(Spica.Colors.fg)
      Text("アプリを開くと、ここに押し目の近い銘柄が出ます。")
        .font(Spica.Typography.caption)
        .foregroundStyle(Spica.Colors.fgMuted)
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    .widgetURL(URL(string: "stockwatcher://"))
  }
}

#Preview(as: .systemMedium) {
  WatchWidget()
} timeline: {
  WatchEntry(date: .now, snapshot: .preview)
}
