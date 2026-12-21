"use client";

import { useState } from "react";
import { receiptPrefix, stepReceipt } from "@/domain/receipt";
import type { Tariff } from "@/domain/pricing";

export function ReceiptNumber({
  method,
  label,
  name,
  initial = "",
}: {
  method: Tariff["method"];
  label: string;
  name: string;
  initial?: string;
}) {
  const [digits, setDigits] = useState(initial);
  const lower = stepReceipt(digits, -1);
  const higher = stepReceipt(digits, 1);
  return (
    <div className="receipt-number">
      <label htmlFor={name}>{label}</label>
      <div className="row">
        <span aria-hidden="true">{receiptPrefix(method)}</span>
        <input
          id={name}
          name={name}
          inputMode="numeric"
          autoComplete="off"
          required
          pattern="[0-9]{6}"
          placeholder="6 digit"
          maxLength={6}
          value={digits}
          onChange={(e) =>
            setDigits(e.target.value.replace(/\D/g, "").slice(0, 6))
          }
        />
        <button
          type="button"
          aria-label="Kurangi nomor resi"
          disabled={!lower}
          onClick={() => setDigits(lower)}
        >
          −
        </button>
        <button
          type="button"
          aria-label="Tambah nomor resi"
          disabled={!higher}
          onClick={() => setDigits(higher)}
        >
          +
        </button>
      </div>
    </div>
  );
}
