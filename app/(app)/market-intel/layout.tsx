import { MiTabs } from "@/components/mi-tabs";

export default function MarketIntelLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <MiTabs />
      {children}
    </>
  );
}
