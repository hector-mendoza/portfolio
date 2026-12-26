import { Suspense } from "react";
import Home from "@/components/home/home";

/** Title, description and social image come from app/layout.jsx. */
export default function HomePage() {
  return (
    <Suspense>
      <Home />
    </Suspense>
  );
}
