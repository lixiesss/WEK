# WEK interface system

The Indonesian operations UI uses the speed-wing WEK wordmark as a provisional digital identity. It is absent from receipt output. Source tokens live in src/app/globals.css. Use scoped entry and print styles for their specialized layouts.

| Token | Light | Purpose |
| --- | --- | --- |
| paper / surface | #F7F7F5 / #FFFFFF | Workspace and panels |
| ink / muted | #222321 / #686965 | Content and secondary labels |
| line / edge | #E5E5E1 / #D8D9D5 | Separators and input edges |
| brand / primary | #A5242E | Actions, selected navigation and links |
| chart / gold | #AE3039 / #E5B043 | Air and sea data series |
| good / positive | #147351 / #E6F6EE | Settled with a text label |
| warn / pending | #8D560C / #FFF4DC | Unsettled with a text label |

Respect system dark mode. Keep overlays black on white. Use locally hosted Inter Variable with tabular figures. Body 14 px, labels and tables 13 px, metadata 12–13 px, section titles 17 px and page titles 24–28 px. Use 400–500 for reading, 550–600 for controls and 650–670 for headings. Use Lucide outline icons at 16–19 px with accessible labels on standalone buttons.

- Layout uses 4, 8, 12, 16, 20, 24 and 32 px spacing with 22 px panel padding. The desktop rail is 224 px, collapsible to 80 px. At 1200 px reduce gutters. At 960 px use a drawer. At 767 px stack charts, use paired summary metrics and enlarge controls. Parcel inputs adapt to the form container.
- Surfaces have 13 px corners, 1 px borders and a 1 px low-opacity shadow. Controls have 8 px corners. Use one primary red action per task, white outlined alternatives and quiet navigation. Prefer text labels to icon-only shortcuts.
- Provide visible labels, keyboard focus, native selects and dialogs, logical reading order and inline validation. Aim for 4.5:1 text contrast and 44 px touch targets. Honor reduced motion. Keep hover transitions near 150 ms.
- Tables align numbers right where practical. Use horizontal scrolling inside the table region. Provide page counts, meaningful empty states, applied filters and drill-down links.
- Loading routes announce progress. Reserve skeletons for slow, stable layouts. Dialogs show request errors in place. Confirm saves with a status message. Confirm irreversible actions explicitly. Keep reprint reasons visible in history.
- Keep the quote sticky on tall desktops. Disable submission while saving. Never print branding, calibration guides, serial numbers or navigation on actual receipt stock.
