import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';

const mockPush = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: mockPush }) }));

// Mock the heavy Google Maps dependency
jest.mock('@react-google-maps/api', () => ({
    GoogleMap: ({ children }: any) => <div data-testid="google-map">{children}</div>,
    useJsApiLoader: () => ({ isLoaded: true }),
    Autocomplete: ({ children }: any) => <div>{children}</div>,
    DirectionsRenderer: () => null,
    Marker: () => null,
    InfoWindow: () => null,
}));

jest.mock('react-icons/fi', () => ({
    FiMapPin: () => <span>pin</span>,
    FiTruck: () => <span>truck</span>,
    FiDollarSign: () => <span>$</span>,
    FiClock: () => <span>clock</span>,
    FiPackage: () => <span>pkg</span>,
    FiX: () => <span>x</span>,
    FiCheck: () => <span>check</span>,
    FiAlertCircle: () => <span>alert</span>,
    FiChevronRight: () => <span>›</span>,
}));

jest.mock('@/components/common/PageBreadCrumb', () => ({
    __esModule: true, default: ({ pageTitle }: any) => <h2>{pageTitle}</h2>,
}));
jest.mock('@/components/form/Label', () => ({
    __esModule: true, default: ({ children }: any) => <label>{children}</label>,
}));
jest.mock('@/components/ui/button/Button', () => ({
    __esModule: true, default: ({ children, onClick, disabled }: any) => (
        <button onClick={onClick} disabled={disabled}>{children}</button>
    ),
}));

import RoutePlanningPage from '../page';

beforeEach(() => {
    global.fetch = jest.fn().mockResolvedValue({
        ok: true, json: async () => ({ data: [] }),
    }) as jest.Mock;
});

describe('Route Planning Page', () => {
    test('renders Route Planning heading', async () => {
        render(<RoutePlanningPage />);
        await waitFor(() => {
            expect(screen.getByText('Route Planning')).toBeInTheDocument();
        });
    });

    test('renders breadcrumb', async () => {
        render(<RoutePlanningPage />);
        await waitFor(() => {
            expect(screen.getByText('Route Planning & Cost')).toBeInTheDocument();
        });
    });

    test('renders Plan Your Route card', async () => {
        render(<RoutePlanningPage />);
        await waitFor(() => {
            expect(screen.getByText('Plan Your Route')).toBeInTheDocument();
        });
    });

    test('renders Origin and Destination labels', async () => {
        render(<RoutePlanningPage />);
        await waitFor(() => {
            expect(screen.getByText('Origin (Your Warehouse)')).toBeInTheDocument();
            expect(screen.getByText('Destination (Customer)')).toBeInTheDocument();
        });
    });

    test('renders Vehicle Type dropdown', async () => {
        render(<RoutePlanningPage />);
        await waitFor(() => {
            expect(screen.getByText('Vehicle Type')).toBeInTheDocument();
            expect(screen.getByText('Standard Truck')).toBeInTheDocument();
        });
    });

    test('renders Calculate Route button', async () => {
        render(<RoutePlanningPage />);
        await waitFor(() => {
            expect(screen.getByText('Calculate Route')).toBeInTheDocument();
        });
    });

    test('renders google map', async () => {
        render(<RoutePlanningPage />);
        await waitFor(() => {
            expect(screen.getByTestId('google-map')).toBeInTheDocument();
        });
    });

    test('renders Add Waypoint button', async () => {
        render(<RoutePlanningPage />);
        await waitFor(() => {
            expect(screen.getByText('+ Add Waypoint')).toBeInTheDocument();
        });
    });

    test('clicking Add Waypoint adds a waypoint input', async () => {
        render(<RoutePlanningPage />);
        await waitFor(() => screen.getByText('+ Add Waypoint'));
        fireEvent.click(screen.getByText('+ Add Waypoint'));
        await waitFor(() => {
            expect(screen.getByPlaceholderText('Waypoint 1')).toBeInTheDocument();
        });
    });

    test('renders Clear button', async () => {
        render(<RoutePlanningPage />);
        await waitFor(() => {
            expect(screen.getByText('Clear')).toBeInTheDocument();
        });
    });
});
