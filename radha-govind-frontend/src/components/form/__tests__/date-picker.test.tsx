import React from "react";
import { render, screen } from "@testing-library/react";
import DatePicker from "../date-picker";
import "@testing-library/jest-dom";
import flatpickr from "flatpickr";

// Mock flatpickr
jest.mock("flatpickr", () => {
    const mockFlatpickr = jest.fn(() => ({
        destroy: jest.fn(),
    }));
    return {
        __esModule: true,
        default: mockFlatpickr,
    };
});

// Mock icons and Label
jest.mock("../../icons", () => ({
    CalenderIcon: () => <div data-testid="calendar-icon" />,
}));

jest.mock("../Label", () => ({
    __esModule: true,
    default: ({ children, htmlFor }: { children: React.ReactNode; htmlFor: string }) => (
        <label htmlFor={htmlFor}>{children}</label>
    ),
}));

describe("DatePicker Component", () => {
    const defaultProps = {
        id: "test-date-picker",
        label: "Select Date",
        placeholder: "YYYY-MM-DD",
    };

    beforeEach(() => {
        jest.clearAllMocks();
    });

    test("renders with label and placeholder", () => {
        render(<DatePicker {...defaultProps} />);
        expect(screen.getByText("Select Date")).toBeInTheDocument();
        expect(screen.getByPlaceholderText("YYYY-MM-DD")).toBeInTheDocument();
    });

    test("initializes flatpickr on mount", () => {
        render(<DatePicker {...defaultProps} />);
        expect(flatpickr).toHaveBeenCalledWith("#test-date-picker", expect.objectContaining({
            mode: "single",
            dateFormat: "Y-m-d",
        }));
    });

    test("calls destroy on unmount", () => {
        const { unmount } = render(<DatePicker {...defaultProps} />);
        const instance = ((flatpickr as unknown) as jest.Mock).mock.results[0].value;
        unmount();
        expect(instance.destroy).toHaveBeenCalled();
    });

    test("passes custom mode and defaultDate to flatpickr", () => {
        const customDate = new Date();
        render(<DatePicker {...defaultProps} mode="range" defaultDate={customDate} />);
        expect(flatpickr).toHaveBeenCalledWith("#test-date-picker", expect.objectContaining({
            mode: "range",
            defaultDate: customDate,
        }));
    });
});
