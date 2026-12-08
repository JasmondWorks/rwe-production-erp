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

  /**
   * The combobox is the one branch whose value channel is ambiguous by
   * design: an option id when picked, raw text when typed. Both directions
   * are tested because callers switch on exactly that difference.
   */
  describe("type=combobox", () => {
    const options = [
      { label: "Murata", value: "mfr-murata" },
      { label: "Yageo", value: "mfr-yageo" },
    ];

    it("emits the option value when one is picked", async () => {
      const onValueChange = vi.fn();
      render(
        <Input type="combobox" label="Manufacturer" options={options} onValueChange={onValueChange} />,
      );

      await userEvent.click(screen.getByRole("combobox", { name: /manufacturer/i }));
      await userEvent.click(screen.getByRole("option", { name: "Yageo" }));

      expect(onValueChange).toHaveBeenLastCalledWith("mfr-yageo");
    });

    it("emits raw text for a name that is not in the list", async () => {
      const onValueChange = vi.fn();
      render(
        <Input type="combobox" label="Manufacturer" options={options} onValueChange={onValueChange} />,
      );

      await userEvent.type(
        screen.getByRole("combobox", { name: /manufacturer/i }),
        "Vishay",
      );

      expect(onValueChange).toHaveBeenLastCalledWith("Vishay");
    });

    it("says a typed name will be created", async () => {
      render(<Input type="combobox" label="Manufacturer" options={options} />);
      await userEvent.type(
        screen.getByRole("combobox", { name: /manufacturer/i }),
        "Vishay",
      );
      expect(screen.getByText(/will be added as a new entry/i)).toBeInTheDocument();
    });

    it("filters the list as you type and does not offer to create an exact match", async () => {
      render(<Input type="combobox" label="Manufacturer" options={options} />);
      await userEvent.type(
        screen.getByRole("combobox", { name: /manufacturer/i }),
        "Murata",
      );

      expect(screen.getByRole("option", { name: "Murata" })).toBeInTheDocument();
      expect(screen.queryByRole("option", { name: "Yageo" })).not.toBeInTheDocument();
      expect(screen.queryByText(/will be added as a new entry/i)).not.toBeInTheDocument();
    });

    it("shows the picked option's label, not its id", () => {
      render(<Input type="combobox" label="Manufacturer" options={options} value="mfr-murata" />);
      expect(screen.getByRole("combobox", { name: /manufacturer/i })).toHaveValue("Murata");
    });
  });

  it("marks itself invalid for assistive tech", () => {
    render(<Input label="Quantity" aria-invalid />);
    expect(screen.getByLabelText(/quantity/i)).toHaveAttribute("aria-invalid", "true");
  });
});
