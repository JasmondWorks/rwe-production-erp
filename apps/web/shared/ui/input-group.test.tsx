import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { InputGroup } from "./input-group";

describe("InputGroup", () => {
  it("wires htmlFor, so getByLabelText is itself the assertion", () => {
    render(<InputGroup label="Email address" type="email" />);
    expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
  });

  it("shows the error and hides helpText while erroring", () => {
    render(<InputGroup label="SKU" error="Required" helpText="2 to 40 characters" />);
    expect(screen.getByRole("alert")).toHaveTextContent("Required");
    expect(screen.queryByText(/2 to 40 characters/i)).not.toBeInTheDocument();
  });

  it("shows helpText when there is no error", () => {
    render(<InputGroup label="SKU" helpText="2 to 40 characters" />);
    expect(screen.getByText(/2 to 40 characters/i)).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("renders children instead of Input when given the escape hatch", () => {
    render(
      <InputGroup label="Customer">
        <button type="button">Bespoke control</button>
      </InputGroup>,
    );
    expect(screen.getByRole("button", { name: /bespoke control/i })).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });

  it("flips the password rules at the boundary", async () => {
    render(<InputGroup label="Password" type="password" isPasswordValidationEnabled />);
    // Exact match — the visibility toggle is also labelled "…password".
    const field = screen.getByLabelText("Password");

    await userEvent.type(field, "abcdefg");
    expect(screen.getByText(/at least 8 characters/i)).toBeInTheDocument();

    await userEvent.type(field, "h");
    // The rule stays listed; the tick state is what changes, so assert on the
    // accent class the met state applies.
    const rule = screen.getByText(/at least 8 characters/i);
    expect(rule.className).toContain("text-accent");
  });

  it("swaps the checklist for a single match rule on the confirm field", async () => {
    render(
      <InputGroup
        label="Confirm password"
        type="password"
        isPasswordValidationEnabled
        matchValue="Secret123!"
      />,
    );
    expect(screen.getByText(/passwords match/i)).toBeInTheDocument();
    expect(screen.queryByText(/an uppercase letter/i)).not.toBeInTheDocument();

    await userEvent.type(screen.getByLabelText("Confirm password"), "Secret123!");
    expect(screen.getByText(/passwords match/i).className).toContain("text-accent");
  });
});
