"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type {
  Shipment,
  Rate,
  Profile,
  PrintEvent,
  RepeatData,
} from "@/domain/types";
import ShipmentForm from "./ShipmentForm";
import PrintPanel from "./PrintPanel";
import { post } from "./Chrome";
export function Entry({
  tariffs,
  suggestions,
  today,
  staff,
  repeat,
}: {
  tariffs: Rate[];
  suggestions: Record<Rate["method"], string>;
  today: string;
  staff: string;
  repeat?: RepeatData;
}) {
  return (
    <ShipmentForm
      repeat={repeat}
      tariffs={tariffs}
      suggestions={suggestions}
      today={today}
      staff={staff}
      onSave={async (data) => {
        const result = await post("shipment", data);
        location.assign("/pengiriman/" + result.id + "?saved=1");
      }}
    />
  );
}
export function Printing(props: {
  shipment: Shipment;
  profiles: Profile[];
  history: PrintEvent[];
  owner: boolean;
}) {
  const router = useRouter();
  return (
    <PrintPanel
      {...props}
      mutate={async (action, data) => {
        await post(action, data);
        router.refresh();
      }}
    />
  );
}
export function Settle({ id, receipt }: { id: string; receipt: string }) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const router = useRouter();
  return (
    <>
      <button
        className="primary"
        disabled={busy}
        onClick={async () => {
          if (
            !confirm("Konfirmasi pembayaran penuh untuk resi " + receipt + "?")
          )
            return;
          setBusy(true);
          try {
            await post("settle", { id, receipt });
            router.refresh();
          } catch (e) {
            setError((e as Error).message);
            setBusy(false);
          }
        }}
      >
        Catat pelunasan
      </button>
      {error && <p role="alert">{error}</p>}
    </>
  );
}
