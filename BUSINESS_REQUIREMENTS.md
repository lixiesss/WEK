# WEK business rules

PT Wijaya Ekspress Kencana operates air and sea cargo services, primarily between Surabaya and Kalimantan. The initial release supports existing administrative and paper-based workflows. The business owner controls rule changes, major scope changes, spending and production deployment.

## Shipment and customer records

- Register the number already printed on the physical receipt, transaction date, sender and recipient details, destination, service, one or more parcels (koli), fees, payment, notes and responsible staff. Each transaction has a permanent internal ID independent of its receipt number.
- Record a description per parcel. Actual weight in kilograms and length, width and height in centimeters are mandatory for every parcel. Calculate volumetric weight, chargeable weight, base freight and totals automatically. Staff cannot override base freight.
- Search and reuse customer contacts, addresses and previous shipment details. Support customer notes, shipment histories and summaries. Retain sender and recipient snapshots so contact changes cannot affect historical receipts. Collect only relevant information.

## Pricing

The following values apply to Banjarmasin. Each destination and service uses its approved tariff. Owners manage tariffs through the application. Save the applied tariff with each transaction and keep historical calculations unchanged when a tariff changes. No customer-specific pricing applies.

| Service       | IDR per kg | Minimum IDR per receipt |        Weight threshold | Volumetric divisor | Rounding                                                                           |
| ------------- | ---------: | ----------------------: | ----------------------: | -----------------: | ---------------------------------------------------------------------------------- |
| Pesawat (air) |     30,000 |                  40,000 | 1 kg minimum per parcel |              5,000 | Retain whole kg for fractions through 0.2 kg inclusive. Round larger fractions up. |
| Kapal (sea)   |      2,000 |                  50,000 |       25 kg per receipt |              4,000 | Round up to the next whole kg unless already integral.                             |

1. For each parcel, calculate volumetric kg as length × width × height divided by the service divisor. Round actual and volumetric weight separately. Use the greater result. The owner confirmed a **minimum of 1 kg per air parcel**, including when both weights are at most 0.2 kg.
2. Sum the parcel results to obtain total chargeable kg. Apply the sea weight threshold once to the receipt for pricing. Multiply by the applicable rate and enforce the minimum receipt charge once. Keep actual and chargeable weight totals distinct.
3. Use exact decimal comparisons and whole rupiah. Avoid early rounding of volume or dimensions. Seek an owner decision for material unconfirmed cases.

The following air examples apply when actual weight governs the price.

| Actual kg          | Base IDR |
| ------------------ | -------: |
| 0.8, 1.2           |   40,000 |
| 1.3, 2.0, 2.1, 2.2 |   60,000 |
| 2.3, 3.1, 3.2      |   90,000 |
| 3.3                |  120,000 |

## Additional fees and payments

Store all four manually entered fees separately. Group them only for printing.

| Receipt field | Value                                       |
| ------------- | ------------------------------------------- |
| Biaya         | Base freight + Packing + Pickup + Insurance |
| Terusan       | Forwarding fee                              |
| Total         | Biaya + Terusan                             |

**Lunas** means freight has been paid. **Bayar Tujuan** means freight is payable at the destination. Track settlement separately and retain payment history. Settling a Bayar Tujuan shipment preserves its original arrangement. Neither arrangement establishes product cash on delivery, credit terms or accounting recognition.

## Physical receipts

- Use existing three-layer, preprinted, pressure-copy stock measuring 210 × 110 mm in landscape orientation. Print only variable data. Preserve the preprinted serial and do not duplicate the existing printed layout. New and replacement receipts use U for air or L for sea, followed by a space and exactly six digits including leading zeros. After service selection, suggest the latest saved number for that service plus one when available. Operators can adjust the suggestion or type the physical serial manually.
- Enforce unique receipt numbers and prevent duplicate submissions under concurrent use. Keep printing status independent of shipment status. Record print history and control reprints. Replacing a damaged or misprinted form preserves the transaction ID and prior serial history.
- Provide preview, configurable field positions in millimeters, horizontal and vertical offsets, and printer-specific calibration profiles. Final coordinates and pressure-copy legibility require testing with the actual forms and compatible impact printer.

## Reporting and access

- Search and filter by receipt, sender, recipient, destination, date range, service, payment arrangement and settlement. Excel and CSV exports must match applied filters.
- Report by date, destination, service, customer and payment status. Include shipment count, parcel count, actual and chargeable kg, base freight, individual additional fees and total transaction value. Transaction value has no confirmed meaning as recognized revenue or profit.
- Derive dashboard metrics, trends, distributions and recent transactions from stored records. Keep synthetic development data isolated. Historical handwritten transactions require no migration.
- Authenticate users and enforce permissions on the server. Trace tariff changes, payment events, receipt actions and historical corrections. Never silently rewrite historical records.

Manifests, tracking, couriers, warehousing, delivery operations, customer portals and accounting integrations are future possibilities outside the initial administrative scope.
