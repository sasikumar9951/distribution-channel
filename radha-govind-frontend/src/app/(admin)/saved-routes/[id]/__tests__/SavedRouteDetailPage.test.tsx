import React from 'react';
import { render, screen, waitFor, fireEvent, act } from '@testing-library/react';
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
    Object.assign(navigator, {
        clipboard: { writeText: jest.fn().mockImplementation(() => Promise.resolve()) },
    });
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

    test('renders Make Private and Regenerate Link buttons for public route', async () => {
        global.fetch = jest.fn().mockResolvedValue({
            ok: true, json: async () => ({ data: { ...mockRoute, is_public: true, share_token: 'test-token' } }),
        }) as jest.Mock;
        render(<SavedRouteDetailPage />);
        await waitFor(() => expect(screen.getByText('Public')).toBeInTheDocument());
        expect(screen.getByText(/Make Private/)).toBeInTheDocument();
        expect(screen.getByText(/Regenerate Link/)).toBeInTheDocument();
        expect(screen.getByDisplayValue(/\/share\/test-token/)).toBeInTheDocument();
    });

    test('handles regenerate token success', async () => {
        render(<SavedRouteDetailPage />);
        await waitFor(() => screen.getByText(/Make Public/));

        global.fetch = jest.fn().mockResolvedValue({
            ok: true, json: async () => ({ data: { ...mockRoute, is_public: true, share_token: 'new-token' } }),
        }) as jest.Mock;

        await act(async () => { fireEvent.click(screen.getByText(/Make Public/)); });
        expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining('/regenerate-token'), expect.anything());
        expect(window.alert).toHaveBeenCalledWith('Share token regenerated successfully!');
    });

    test('handles revoke token success', async () => {
        global.fetch = jest.fn().mockResolvedValue({
            ok: true, json: async () => ({ data: { ...mockRoute, is_public: true, share_token: 'test' } }),
        }) as jest.Mock;
        render(<SavedRouteDetailPage />);
        await waitFor(() => screen.getByText(/Make Private/));

        global.fetch = jest.fn().mockResolvedValue({
            ok: true, json: async () => ({ data: mockRoute }),
        }) as jest.Mock;

        await act(async () => { fireEvent.click(screen.getByText(/Make Private/)); });
        expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining('/revoke-token'), expect.anything());
        expect(window.alert).toHaveBeenCalledWith('Route is now private');
    });

    test('handles copy to clipboard', async () => {
        jest.useFakeTimers();
        global.fetch = jest.fn().mockResolvedValue({
            ok: true, json: async () => ({ data: { ...mockRoute, is_public: true, share_token: 'test-token' } }),
        }) as jest.Mock;

        render(<SavedRouteDetailPage />);
        await waitFor(() => screen.getByText('Copy'));

        fireEvent.click(screen.getByText('Copy'));
        expect(navigator.clipboard.writeText).toHaveBeenCalledWith(expect.stringContaining('/share/test-token'));
        expect(screen.getByText(/Copied/)).toBeInTheDocument();

        act(() => { jest.advanceTimersByTime(2000); });
        expect(screen.getByText('Copy')).toBeInTheDocument();
        jest.useRealTimers();
    });

    test('handles fetch error on mount', async () => {
        const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => { });
        global.fetch = jest.fn().mockResolvedValue({ ok: false }) as jest.Mock;
        render(<SavedRouteDetailPage />);
        await waitFor(() => expect(errorSpy).toHaveBeenCalledWith('Failed to fetch route'));
        errorSpy.mockRestore();
    });

    test('handles regenerate api error', async () => {
        render(<SavedRouteDetailPage />);
        await waitFor(() => screen.getByText(/Make Public/));

        global.fetch = jest.fn().mockRejectedValue(new Error('Network'));
        await act(async () => { fireEvent.click(screen.getByText(/Make Public/)); });
        expect(window.alert).toHaveBeenCalledWith('Error regenerating token');
    });

    test('handles revoke api false response', async () => {
        global.fetch = jest.fn().mockResolvedValue({
            ok: true, json: async () => ({ data: { ...mockRoute, is_public: true, share_token: 'test' } }),
        }) as jest.Mock;
        render(<SavedRouteDetailPage />);
        await waitFor(() => screen.getByText(/Make Private/));

        global.fetch = jest.fn().mockResolvedValue({ ok: false }) as jest.Mock;
        await act(async () => { fireEvent.click(screen.getByText(/Make Private/)); });
        expect(window.alert).toHaveBeenCalledWith('Failed to revoke token');
    });

    test('handles route not found', async () => {
        global.fetch = jest.fn().mockResolvedValue({
            ok: false, status: 404, // falsy ok fails route loading so it renders Not found
        }) as jest.Mock;
        render(<SavedRouteDetailPage />);
        await waitFor(() => expect(screen.getByText('Route not found.')).toBeInTheDocument());
    });
});
