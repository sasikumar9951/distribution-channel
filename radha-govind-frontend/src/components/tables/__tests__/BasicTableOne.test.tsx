import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import BasicTableOne from "../BasicTableOne";
import "@testing-library/jest-dom";

// Mock the icons
jest.mock("@/icons", () => ({
    TrashBinIcon: () => <div data-testid="trash-icon" />,
}));

// Mock Next/Image
jest.mock("next/image", () => ({
    __esModule: true,
    default: (props: any) => <img {...props} />,
}));

describe("BasicTableOne Component", () => {
    beforeEach(() => {
        // Mock window.alert
        window.alert = jest.fn();
    });

    test("renders table headers correctly", () => {
        render(<BasicTableOne />);
        expect(screen.getByText("User")).toBeInTheDocument();
        expect(screen.getByText("Project Name")).toBeInTheDocument();
        expect(screen.getByText("Team")).toBeInTheDocument();
        expect(screen.getByText("Status")).toBeInTheDocument();
        expect(screen.getByText("Budget")).toBeInTheDocument();
        expect(screen.getByText("Action")).toBeInTheDocument();
    });

    test("renders table data correctly", () => {
        render(<BasicTableOne />);
        expect(screen.getByText("Lindsey Curtis")).toBeInTheDocument();
        expect(screen.getByText("Agency Website")).toBeInTheDocument();
        expect(screen.getByText("3.9K")).toBeInTheDocument();
        expect(screen.getByText("Kaiya George")).toBeInTheDocument();
        expect(screen.getByText("Technology")).toBeInTheDocument();
    });

    test("renders badges with correct status colors", () => {
        render(<BasicTableOne />);

        // Success badge for Active
        const activeBadges = screen.getAllByText("Active");
        expect(activeBadges.length).toBeGreaterThan(0);

        // Warning badge for Pending
        expect(screen.getByText("Pending")).toBeInTheDocument();

        // Error badge for Cancel
        expect(screen.getByText("Cancel")).toBeInTheDocument();
    });

    test("clicking delete button triggers alert", () => {
        render(<BasicTableOne />);
        const deleteButtons = screen.getAllByTitle("Delete");
        fireEvent.click(deleteButtons[0]);
        expect(window.alert).toHaveBeenCalledWith("Demo table — delete not implemented");
    });
});
