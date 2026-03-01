import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';

jest.mock('next/navigation', () => ({ useParams: () => ({ id: '5' }) }));
jest.mock('@/components/common/PageBreadCrumb', () => ({ __esModule: true, default: ({ pageTitle }: any) => <h2>{pageTitle}</h2> }));
jest.mock('@/components/common/ComponentCard', () => ({ __esModule: true, default: ({ title, children }: any) => <div><h3>{title}</h3>{children}</div> }));
jest.mock('@/components/ui/loader/Loader', () => ({ __esModule: true, default: () => <div data-testid="loader">Loading...</div> }));
jest.mock('@/components/ui/button/Button', () => ({ __esModule: true, default: ({ children, onClick, disabled }: any) => <button onClick={onClick} disabled={disabled}>{children}</button> }));

import SavedRouteDetailPage from '../page';

const mockRoute = {
    id: 5, origin: 'Chennai', destination: 'Mumbai',
    distance: '1400 km', duration: '20h', cost: 18000,
    waypoints: null, is_public: false, share_token: null,
};

beforeEach(() => {
    window.alert = jest.fn();
    window.confirm = jest.fn().mockReturnValue(true);
    global.fetch = jest.fn().mockResolvedValue({
        ok: true, json: async () => ({ data: mockRoute }),
    }) as jest.Mock;
});

describe('Saved Route Detail Page', () => {
    test('renders loading initially', () => {
        global.fetch = jest.fn().mockReturnValue(new Promise(() => { })) as jest.Mock;
        render(<SavedRouteDetailPage />);
        expect(screen.getByTestId('loader')).toBeInTheDocument();
    });

    test('renders route details', async () => {
        render(<SavedRouteDetailPage />);
        await waitFor(() => expect(screen.getByText('Route Details')).toBeInTheDocument());
        expect(screen.getByText('Chennai')).toBeInTheDocument();
        expect(screen.getByText('Mumbai')).toBeInTheDocument();
    });

    test('renders Privacy & Sharing section', async () => {
        render(<SavedRouteDetailPage />);
        await waitFor(() => expect(screen.getByText('Privacy & Sharing')).toBeInTheDocument());
    });

    test('renders Make Public button for private route', async () => {
        render(<SavedRouteDetailPage />);
        await waitFor(() => expect(screen.getByText(/Make Public/)).toBeInTheDocument());
    });

    test('renders Private status badge for private route', async () => {
        render(<SavedRouteDetailPage />);
        await waitFor(() => expect(screen.getByText('Private')).toBeInTheDocument());
    });
});
