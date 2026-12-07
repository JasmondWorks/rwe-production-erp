import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { Input } from "./input";

/**
 * One test per `type` branch. A regression in the select or radio branch is
 * invisible otherwise, and those branches are exactly the ones that silently
 * submit undefined when wired with register().
 */
describe("Input", () => {
  it("wires the label to the control", () => {
    render(<Input label="Delivery reference" />);
    expect(screen.getByLabelText(/delivery reference/i)).toBeInTheDocument();
  });

  it("reports changes through onValueChange for plain inputs", async () => {
    const onValueChange = vi.fn();
    render(<Input label="SKU" onValueChange={onValueChange} />);
    await userEvent.type(screen.getByLabelText(/sku/i), "RES");
    expect(onValueChange).toHaveBeenLastCalledWith("RES");
  });

  it("type=password exposes a visibility toggle", async () => {
    render(<Input type="password" label="Password" />);
    // Exact match: the toggle's own accessible name is "Show password", which a
    // loose /password/i query would also match.
    expect(screen.getByLabelText("Password")).toHaveAttribute("type", "password");

    await userEvent.click(screen.getByRole("button", { name: /show password/i }));
    expect(screen.getByLabelText("Password")).toHaveAttribute("type", "text");
  });

  it("type=textarea renders a textarea and reports changes", async () => {
    const onValueChange = vi.fn();
    render(<Input type="textarea" label="Note" onValueChange={onValueChange} />);
    const area = screen.getByLabelText(/note/i);
    expect(area.tagName).toBe("TEXTAREA");
    await userEvent.type(area, "hi");
    expect(onValueChange).toHaveBeenLastCalledWith("hi");
  });

  it("type=select renders the selected label in server-shaped output", () => {
    render(
      <Input
        type="select"
        label="Reason"
        value="DAMAGED"
        options={[
          { label: "Damaged", value: "DAMAGED" },
          { label: "Lost", value: "LOST" },
        ]}
      />,
    );
    // The label is passed explicitly, so it renders without opening the menu.
    expect(screen.getByText("Damaged")).toBeInTheDocument();
  });

  it("type=radio renders each option with its description", () => {
    render(
      <Input
        type="radio"
        label="Direction"
        options={[
          { label: "Increase", value: "INCREASE", description: "Adds a lot" },
          { label: "Decrease", value: "DECREASE" },
        ]}
      />,
    );
    expect(screen.getByRole("radio", { name: /increase/i })).toBeInTheDocument();
    expect(screen.getByText(/adds a lot/i)).toBeInTheDocument();
  });

  it("type=checkbox reports a boolean", async () => {
    const onCheckedChange = vi.fn();
    render(<Input type="checkbox" label="Only low stock" onCheckedChange={onCheckedChange} />);
    await userEvent.click(screen.getByRole("checkbox", { name: /only low stock/i }));
    expect(onCheckedChange).toHaveBeenCalledWith(true);
  });

  it("marks itself invalid for assistive tech", () => {
    render(<Input label="Quantity" aria-invalid />);
    expect(screen.getByLabelText(/quantity/i)).toHaveAttribute("aria-invalid", "true");
  });
});
