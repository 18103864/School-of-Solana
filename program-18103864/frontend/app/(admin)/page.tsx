// app/admin/page.tsx
"use client";

import { useMemo, useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { BN } from "@coral-xyz/anchor";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useContract } from "@/contexts/ContractProvider";

export default function AdminPage() {
  const { connected } = useWallet();
  const { initializeMarketplace, updateMarketplaceFee } = useContract();

  const [fee, setFee] = useState(300); // 3%
  const [busy, setBusy] = useState(false);

  const initMarketplace = async () => {
    try {
      if (!connected) throw new Error("Connect wallet");
      setBusy(true);
      await initializeMarketplace(new BN(fee));
      alert("Marketplace initialized");
    } catch (e: any) {
      console.error(e);
      alert(e.message);
    } finally {
      setBusy(false);
    }
  };

  const updateFee = async () => {
    try {
      if (!connected) throw new Error("Connect wallet");
      setBusy(true);
      await updateMarketplaceFee(new BN(fee));
      alert("Fee updated");
    } catch (e: any) {
      console.error(e);
      alert(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Marketplace Admin</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="mb-1 block text-sm text-slate-400">Fee (basis points)</label>
            <input
              type="number"
              value={fee}
              onChange={(e) => setFee(Number(e.target.value))}
              className="w-full rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div className="flex gap-2">
            <Button disabled={busy} onClick={initMarketplace}>Initialize</Button>
            <Button variant="secondary" disabled={busy} onClick={updateFee}>Update Fee</Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}