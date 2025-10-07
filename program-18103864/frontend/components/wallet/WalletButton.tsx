// components/wallet/WalletButton.tsx
"use client";

import Image from "next/image";
import { Button } from "../ui/button";
import { useEffect, useState } from "react";

interface WalletButtonProps {
  name: string;
  iconPath: string;
  onClick: () => void;
}

export default function WalletButton({ name, iconPath, onClick }: WalletButtonProps) {
  const [icon, setIcon] = useState<string | null>(null);

  useEffect(() => {
    const path = iconPath.startsWith("/") ? iconPath : `/${iconPath}`;
    setIcon(path);
  }, [iconPath]);

  return (
    <Button
      variant="outline"
      className="flex h-[40px] w-full items-center justify-start gap-3 border-black bg-inherit px-4 py-2 hover:bg-primary/55"
      onClick={onClick}
    >
      {icon && <Image src={icon} alt={name} width={24} height={24} className="rounded-full" />}
      <span className="text-sm font-normal">{name}</span>
    </Button>
  );
}