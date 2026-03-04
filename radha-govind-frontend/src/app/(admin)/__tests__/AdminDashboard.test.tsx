import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';

const mockPush = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('@/components/common/PageBreadCrumb', () => ({
    __esModule: true, default: ({ pageTitle }: { pageTitle: string }) => <h2>{pageTitle}</h2>,
}));
jest.mock('@/components/ui/loader/Loader', () => ({
    __esModule: true, default: () => <div data-testid="loader">Loading...</div>,
}));
jest.mock('react-icons/fi', () => ({
    FiDollarSign: () => <span>$</span>, FiPackage: () => <span>pkg</span>,
    FiUsers: () => <span>users</span>, FiBriefcase: () => <span>brief</span>,
    FiMapPin: () => <span>pin</span>, FiMail: () => <span>mail</span>,
    FiTrendingUp: () => <span>trend</span>, FiCheckCircle: () => <span>check</span>,
    FiClock: () => <span>clock</span>, FiAlertCircle: () => <span>alert</span>,
    FiRefreshCw: () => <span>refresh</span>,
}));

import DashboardPage from '../page';

beforeEach(() => {
    global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ success: true, customers: 5, orders: 10, revenue: 50000, manufacturers: 3, savedRoutes: 2, pendingQuotations: 1, data: [] }),
    }) as jest.Mock;
});

describe('Dashboard / Admin Page', () => {
    test('shows loader while fetching', () => {
        global.fetch = jest.fn().mockReturnValue(new Promise(() => { })) as jest.Mock;
        render(<DashboardPage />);
        expect(screen.getByTestId('loader')).toBeInTheDocument();
    });

    test('renders dashboard after data loads', async () => {
        render(<DashboardPage />);
        await waitFor(() => {
            expect(screen.getByText('Analytics Dashboard')).toBeInTheDocument();
        });
    });

    test('shows Logistics Command Center heading', async () => {
        render(<DashboardPage />);
        await waitFor(() => {
            expect(screen.getByText('Logistics Command Center')).toBeInTheDocument();
        });
    });

    test('renders KPI card titles', async () => {
        render(<DashboardPage />);
        await waitFor(() => {
            expect(screen.getByText('Total Revenue')).toBeInTheDocument();
            expect(screen.getByText('Total Orders')).toBeInTheDocument();
        });
    });

    test('renders Saved Routes section', async () => {
        render(<DashboardPage />);
        await waitFor(() => {
            expect(screen.getByText('Saved Routes')).toBeInTheDocument();
        });
    });

    test('renders Revenue Trends section', async () => {
        render(<DashboardPage />);
        await waitFor(() => {
            expect(screen.getByText('Revenue Trends')).toBeInTheDocument();
        });
    });
});
