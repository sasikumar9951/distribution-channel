import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';

jest.mock('next/navigation', () => ({ useParams: () => ({ token: 'abc123' }) }));
jest.mock('@/components/ui/loader/Loader', () => ({ __esModule: true, default: () => <div data-testid="loader">Loading...</div> }));

import SharedRoutePage from '../page';

const mockRoute = {
    id: 3, origin: 'Delhi', destination: 'Agra',
    distance: '250 km', duration: '3h', cost: 4000,
    waypoints: null, is_public: true,
};

beforeEach(() => {
    global.fetch = jest.fn().mockResolvedValue({
        ok: true, json: async () => ({ data: mockRoute }),
    }) as jest.Mock;
});

describe('Shared Route Page', () => {
    test('renders loading initially', () => {
        global.fetch = jest.fn().mockReturnValue(new Promise(() => { })) as jest.Mock;
        render(<SharedRoutePage />);
        expect(screen.getByTestId('loader')).toBeInTheDocument();
    });

    test('renders route details after load', async () => {
        render(<SharedRoutePage />);
        await waitFor(() => expect(screen.getByText('Delhi')).toBeInTheDocument());
        expect(screen.getByText('Agra')).toBeInTheDocument();
    });

    test('renders Shared Route heading with id', async () => {
        render(<SharedRoutePage />);
        await waitFor(() => expect(screen.getByText('Shared Route #3')).toBeInTheDocument());
    });

    test('renders Open in Google Maps link', async () => {
        render(<SharedRoutePage />);
        await waitFor(() => expect(screen.getByText('Open in Google Maps')).toBeInTheDocument());
    });

    test('shows error if fetch fails', async () => {
        (global.fetch as jest.Mock).mockResolvedValueOnce({ ok: false, text: async () => 'Not found' });
        render(<SharedRoutePage />);
        await waitFor(() => expect(screen.getByText(/Failed to fetch shared route/)).toBeInTheDocument());
    });

    test('shows not found if route is null', async () => {
        (global.fetch as jest.Mock).mockResolvedValueOnce({ ok: true, json: async () => ({ data: null }) });
        render(<SharedRoutePage />);
        await waitFor(() => expect(screen.getByText('Shared route not found or not public.')).toBeInTheDocument());
    });
});
