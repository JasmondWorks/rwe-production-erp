import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import { Button } from "./button";

describe("Button", () => {
  it("renders its label", () => {
    render(<Button>Save receipt</Button>);
    expect(screen.getByRole("button", { name: /save receipt/i })).toBeInTheDocument();
  });

  it("handles clicks", () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Complete</Button>);
    fireEvent.click(screen.getByRole("button", { name: /complete/i }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("can be disabled", () => {
    render(<Button disabled>Nope</Button>);
    expect(screen.getByRole("button", { name: /nope/i })).toBeDisabled();
  });

  it("renders a single child through Slot when asChild", () => {
    // Radix Slot needs exactly one element child; rendering the spinner slot
    // alongside it threw "Slot failed to slot onto its children" and 500'd
    // every page with a link-styled button.
    render(
      <Button asChild>
        <a href="#record">
          <span aria-hidden>+</span>
          Record delivery
        </a>
      </Button>,
    );
    const link = screen.getByRole("link", { name: /record delivery/i });
    expect(link).toBeInTheDocument();
    expect(link).toHaveAttribute("data-slot", "button");
  });

  it("is disabled and busy while loading", () => {
    render(<Button isLoading>Saving</Button>);
    const button = screen.getByRole("button", { name: /saving/i });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-busy", "true");
  });
});
