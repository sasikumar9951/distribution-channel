import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import MultiSelect from "../MultiSelect";
import "@testing-library/jest-dom";

describe("MultiSelect Component", () => {
    const options = [
        { value: "1", text: "Option 1", selected: false },
        { value: "2", text: "Option 2", selected: false },
        { value: "3", text: "Option 3", selected: false },
    ];

    const defaultProps = {
        label: "Select Options",
        options,
        onChange: jest.fn(),
    };

    beforeEach(() => {
        jest.clearAllMocks();
    });

    test("renders label and placeholder when no options selected", () => {
        render(<MultiSelect {...defaultProps} />);
        expect(screen.getByText("Select Options")).toBeInTheDocument();
        expect(screen.getByPlaceholderText("Select option")).toBeInTheDocument();
    });

    test("toggles dropdown when clicked", () => {
        render(<MultiSelect {...defaultProps} />);
        const dropdown = screen.getByRole("button", { name: /Select option/i });

        // Initially closed
        expect(screen.queryByText("Option 1")).not.toBeInTheDocument();

        // Open
        fireEvent.click(dropdown);
        expect(screen.getByText("Option 1")).toBeInTheDocument();
        expect(screen.getByText("Option 2")).toBeInTheDocument();

        // Close
        fireEvent.click(dropdown);
        expect(screen.queryByText("Option 1")).not.toBeInTheDocument();
    });

    test("toggles dropdown with Enter and Space keys", () => {
        render(<MultiSelect {...defaultProps} />);
        const dropdown = screen.getByRole("button", { name: /Select option/i });

        // Enter to open
        fireEvent.keyDown(dropdown, { key: "Enter" });
        expect(screen.getByText("Option 1")).toBeInTheDocument();

        // Enter to close
        fireEvent.keyDown(dropdown, { key: "Enter" });
        expect(screen.queryByText("Option 1")).not.toBeInTheDocument();

        // Space to open
        fireEvent.keyDown(dropdown, { key: " " });
        expect(screen.getByText("Option 1")).toBeInTheDocument();
    });

    test("selects an option", () => {
        render(<MultiSelect {...defaultProps} />);
        const dropdown = screen.getByRole("button", { name: /Select option/i });
        fireEvent.click(dropdown);

        const option1 = screen.getAllByText("Option 1")[0];
        fireEvent.click(option1);

        expect(defaultProps.onChange).toHaveBeenCalledWith(["1"]);
        expect(screen.getAllByText("Option 1")[0]).toBeInTheDocument();
    });

    test("toggles an option off by clicking it again", () => {
        render(<MultiSelect {...defaultProps} defaultSelected={["1"]} />);
        const dropdown = screen.getByRole("button", { name: /Option 1/i });
        fireEvent.click(dropdown); // open

        const option1 = screen.getAllByText("Option 1")[1]; // The one in the dropdown
        fireEvent.click(option1);

        expect(defaultProps.onChange).toHaveBeenCalledWith([]);
    });

    test("removes an option using the X button", () => {
        render(<MultiSelect {...defaultProps} defaultSelected={["1"]} />);
        const removeBtn = screen.getByLabelText("Remove option");
        fireEvent.click(removeBtn);
        expect(defaultProps.onChange).toHaveBeenCalledWith([]);
    });

    test("does not open when disabled", () => {
        render(<MultiSelect {...defaultProps} disabled={true} />);
        const dropdown = screen.getByRole("button", { name: /Select option/i });
        fireEvent.click(dropdown);
        expect(screen.queryByText("Option 1")).not.toBeInTheDocument();
    });

    test("handles empty options array", () => {
        render(<MultiSelect {...defaultProps} options={[]} />);
        const dropdown = screen.getByRole("button", { name: /Select option/i });
        fireEvent.click(dropdown);
        expect(screen.queryByRole("listitem")).not.toBeInTheDocument();
    });

    test("handles defaultSelected values not in options", () => {
        render(<MultiSelect {...defaultProps} defaultSelected={["non-existent"]} />);
        // It renders a bubble with empty text, so no placeholder
        expect(screen.queryByPlaceholderText("Select option")).not.toBeInTheDocument();
        expect(screen.getByLabelText("Remove option")).toBeInTheDocument();
    });

    test("toggles dropdown when clicking the arrow button", () => {
        render(<MultiSelect {...defaultProps} />);
        const arrowBtn = screen.getByRole("button", { name: "" }); // The one with the SVG arrow

        fireEvent.click(arrowBtn);
        expect(screen.getByText("Option 1")).toBeInTheDocument();
    });
});
