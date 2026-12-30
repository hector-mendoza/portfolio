import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import AskBar from "./ask-bar";
import { Ask, SectionAsks, StageContext } from "./stage-context";
import { useNewStage } from "./use-new-stage";

function Page() {
  const { stage, rootRef } = useNewStage({ welcome: "Hi.", arrivals: { top: () => null } });
  return (
    <StageContext value={stage}>
      <div ref={rootRef}>
        <section id="top" data-section="">
          <SectionAsks section="top">
            <Ask>Tidy up</Ask>
          </SectionAsks>
        </section>
        <AskBar />
      </div>
    </StageContext>
  );
}

afterEach(() => vi.restoreAllMocks());

describe("AskBar", () => {
  it("is there at its full width the first time, so the page does not shift while it loads", () => {
    // Every button makes the bar wider, as in a browser.
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(function () {
      return this.querySelectorAll("button").length * 100;
    });
    const animate = vi.spyOn(Element.prototype, "animate");

    render(<Page />);

    expect(screen.getByRole("button", { name: "Tidy up", hidden: true })).toBeInTheDocument();
    expect(animate).toHaveBeenCalled();
    expect(animate.mock.calls.filter(([keyframes]) => "width" in keyframes)).toEqual([]);
  });
});
