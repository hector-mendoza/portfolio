import Home from "@/components/home/home";
import { onest } from "./fonts";

export const viewport = {
  themeColor: "#e6eaee",
};

/** Title, description and social image come from app/layout.jsx. The page itself is components/home. */
export default function HomePage() {
  return (
    <div className={onest.variable}>
      <Home />
    </div>
  );
}
