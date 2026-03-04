import React from "react";
import { render, screen } from "@testing-library/react";
import DatePicker from "../date-picker";
import flatpickr from "flatpickr";
import "@testing-library/jest-dom";

// Mock flatpickr
jest.mock("flatpickr", () => {
    const mockDestroy = jest.fn();
    const mockFlatpickr = jest.fn(() => ({
        destroy: mockDestroy,
    }));
    return {
        __esModule: true,
        default: mockFlatpickr,
    };
});

// Mock Icons to avoid potential issues
jest.mock("../../../icons", () => ({
    CalenderIcon: () => <div data-testid="calendar-icon" />,
}));

// Mock Label to keep tests focused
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

    test("renders label and input with placeholder", () => {
        render(<DatePicker {...defaultProps} />);
        expect(screen.getByText("Select Date")).toBeInTheDocument();
        expect(screen.getByPlaceholderText("YYYY-MM-DD")).toBeInTheDocument();
    });

    test("initializes flatpickr on mount", () => {
        render(<DatePicker {...defaultProps} />);
        expect(flatpickr).toHaveBeenCalledWith("#test-date-picker", expect.objectContaining({
            mode: "single",
            static: true,
            monthSelectorType: "static",
            dateFormat: "Y-m-d",
        }));
    });

    test("destroys flatpickr on unmount (single instance)", () => {
        const { unmount } = render(<DatePicker {...defaultProps} />);
        const mockFlatpickrInstance = (flatpickr as unknown as jest.Mock).mock.results[0].value;
        unmount();
        expect(mockFlatpickrInstance.destroy).toHaveBeenCalled();
    });

    test("skips destroy on unmount (array instance)", () => {
        const mockDestroy = jest.fn();
        (flatpickr as unknown as jest.Mock).mockReturnValueOnce([{ destroy: mockDestroy }]);
        const { unmount } = render(<DatePicker {...defaultProps} />);
        unmount();
        // The component only calls destroy if it's NOT an array (based on line 37)
        expect(mockDestroy).not.toHaveBeenCalled();
    });

    test("initializes flatpickr with custom mode and defaultDate", () => {
        const customDate = new Date();
        render(<DatePicker {...defaultProps} mode="range" defaultDate={customDate} />);
        expect(flatpickr).toHaveBeenCalledWith("#test-date-picker", expect.objectContaining({
            mode: "range",
            defaultDate: customDate,
        }));
    });

    test("handles missing optional label", () => {
        render(<DatePicker id="test-id" />);
        expect(screen.queryByText("Select Date")).not.toBeInTheDocument();
        expect(screen.getByRole("textbox")).toBeInTheDocument();
    });
});
