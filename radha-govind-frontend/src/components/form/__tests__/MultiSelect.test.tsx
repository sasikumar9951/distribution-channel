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

    test("selects an option", () => {
        render(<MultiSelect {...defaultProps} />);
        const dropdown = screen.getByRole("button", { name: /Select option/i });
        fireEvent.click(dropdown);

        const option1 = screen.getAllByText("Option 1")[0];
        fireEvent.click(option1);

        expect(defaultProps.onChange).toHaveBeenCalledWith(["1"]);
        expect(screen.getAllByText("Option 1")[0]).toBeInTheDocument();
    });

    test("removes a selected option", () => {
        render(<MultiSelect {...defaultProps} defaultSelected={["1"]} />);

        const removeButton = screen.getByLabelText("Remove option");
        fireEvent.click(removeButton);

        expect(defaultProps.onChange).toHaveBeenCalledWith([]);
        expect(screen.queryByText("Option 1")).not.toBeInTheDocument();
    });

    test("does not open when disabled", () => {
        render(<MultiSelect {...defaultProps} disabled={true} />);
        const dropdown = screen.getByRole("button", { name: /Select option/i });
        fireEvent.click(dropdown);

        expect(screen.queryByText("Option 1")).not.toBeInTheDocument();
    });
});
