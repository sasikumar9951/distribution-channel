import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import PhoneInput from "../PhoneInput";
import "@testing-library/jest-dom";

describe("PhoneInput Component", () => {
    const countries = [
        { code: "US", label: "+1" },
        { code: "IN", label: "+91" },
        { code: "GB", label: "+44" },
    ];

    const defaultProps = {
        countries,
        onChange: jest.fn(),
    };

    beforeEach(() => {
        jest.clearAllMocks();
    });

    test("renders with default values", () => {
        render(<PhoneInput {...defaultProps} />);
        const select = screen.getByRole("combobox");
        const input = screen.getByPlaceholderText("+1 (555) 000-0000");

        expect(select).toHaveValue("US");
        expect(input).toHaveValue("+1");
    });

    test("updates phone number when country changes", () => {
        render(<PhoneInput {...defaultProps} />);
        const select = screen.getByRole("combobox");

        fireEvent.change(select, { target: { value: "IN" } });

        expect(screen.getByRole("textbox")).toHaveValue("+91");
        expect(defaultProps.onChange).toHaveBeenCalledWith("+91");
    });

    test("updates value when typing in phone number input", () => {
        render(<PhoneInput {...defaultProps} />);
        const input = screen.getByRole("textbox");

        fireEvent.change(input, { target: { value: "+123456789" } });

        expect(input).toHaveValue("+123456789");
        expect(defaultProps.onChange).toHaveBeenCalledWith("+123456789");
    });

    test("renders dropdown at the end when selectPosition is 'end'", () => {
        const { container } = render(<PhoneInput {...defaultProps} selectPosition="end" />);
        const selectContainer = container.querySelector(".absolute.right-0");
        expect(selectContainer).toBeInTheDocument();
    });

    test("applies correct padding based on selectPosition", () => {
        const { rerender } = render(<PhoneInput {...defaultProps} selectPosition="start" />);
        expect(screen.getByRole("textbox")).toHaveClass("pl-[84px]");

        rerender(<PhoneInput {...defaultProps} selectPosition="end" />);
        expect(screen.getByRole("textbox")).toHaveClass("pr-[84px]");
    });
});
