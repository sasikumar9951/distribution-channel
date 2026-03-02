import React from 'react';
import { render, screen, waitFor, fireEvent, act } from '@testing-library/react';
import '@testing-library/jest-dom';

jest.mock('@/components/common/PageBreadCrumb', () => ({
    __esModule: true, default: ({ pageTitle }: any) => <h2>{pageTitle}</h2>,
}));
jest.mock('@/components/common/ComponentCard', () => ({
    __esModule: true, default: ({ title, children }: any) => <div><h3>{title}</h3>{children}</div>,
}));
jest.mock('@/components/ui/loader/Loader', () => ({
    __esModule: true, default: () => <div data-testid="loader">Loading...</div>,
}));
jest.mock('@/components/common/ListSearch', () => ({
    __esModule: true, default: ({ value, onChange, placeholder }: any) => (
        <input data-testid="list-search" value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} />
    ),
}));
jest.mock('@/components/form/input/InputField', () => ({
    __esModule: true, default: (props: any) => <input {...props} />,
}));
jest.mock('@/icons', () => ({
    TrashBinIcon: () => <span>🗑</span>,
    PencilIcon: () => <span>✏</span>,
    CheckLineIcon: () => <span>✓</span>,
    CloseLineIcon: () => <span>✗</span>,
}));

import ViewFreightPage from '../page';

const mockFreightData = [
    {
        id: 1, fDate: '2023-10-01T00:00:00.000Z',
        fromParty: 'Sender Corp', toParty: 'Receiver Ltd',
        transportName: 'Fast Truck', items: 'Steel', itemsQty: '10', distance: '100', pmt: '5000',
    },
    {
        id: 2, fDate: '2023-10-02T00:00:00.000Z',
        fromParty: 'Another Org', toParty: 'Second Dest',
        transportName: 'Slow Van', items: 'Wood', itemsQty: '5', distance: '50', pmt: '2000',
    }
];

const setupFetch = (data = mockFreightData) => {
    global.fetch = jest.fn().mockImplementation((url) => {
        if (url.includes('/api/freight')) {
            return Promise.resolve({
                ok: true,
                json: async () => ({ data }),
                status: 200, statusText: 'OK'
            });
        }
        return Promise.resolve({ ok: true, json: async () => ({}) });
    }) as jest.Mock;
};

beforeEach(() => {
    jest.clearAllMocks();
    window.confirm = jest.fn().mockReturnValue(true);
    window.alert = jest.fn();
    jest.spyOn(console, 'error').mockImplementation(() => { });
    jest.spyOn(console, 'warn').mockImplementation(() => { });
    setupFetch();
});

afterEach(() => {
    (console.error as jest.Mock).mockRestore();
    (console.warn as jest.Mock).mockRestore();
});

describe('View Freight Page', () => {
    test('renders loading state initially', () => {
        global.fetch = jest.fn().mockReturnValue(new Promise(() => { })) as jest.Mock;
        render(<ViewFreightPage />);
        expect(screen.getByText('View Freight')).toBeInTheDocument();
        expect(screen.getByTestId('loader')).toBeInTheDocument();
    });

    test('renders freight data and handles search filtering', async () => {
        await act(async () => { render(<ViewFreightPage />); });
        await waitFor(() => expect(screen.getByText('Sender Corp')).toBeInTheDocument());
        expect(screen.getByText('Another Org')).toBeInTheDocument();

        const searchInput = screen.getByTestId('list-search');
        fireEvent.change(searchInput, { target: { value: 'Sender' } });
        expect(screen.getByText('Sender Corp')).toBeInTheDocument();
        expect(screen.queryByText('Another Org')).not.toBeInTheDocument();

        fireEvent.change(searchInput, { target: { value: 'NonExistent' } });
        expect(screen.getByText('No freight records matched your search')).toBeInTheDocument();
    });

    test('handles inline editing, input changes, and saving', async () => {
        await act(async () => { render(<ViewFreightPage />); });
        await waitFor(() => screen.getByText('Sender Corp'));

        fireEvent.click(screen.getAllByTitle('Edit')[0]);
        fireEvent.change(screen.getByDisplayValue('Sender Corp'), { target: { name: 'fromParty', value: 'Updated Sender' } });

        (global.fetch as jest.Mock).mockResolvedValueOnce({ ok: true, json: async () => ({}) });
        await act(async () => { fireEvent.click(screen.getByTitle('Save')); });

        expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining('/api/freight/1'), expect.objectContaining({ method: 'PUT' }));
        expect(window.alert).toHaveBeenCalledWith('Freight updated successfully!');
    });

    test('handles editing cancel', async () => {
        await act(async () => { render(<ViewFreightPage />); });
        await waitFor(() => screen.getByText('Sender Corp'));
        fireEvent.click(screen.getAllByTitle('Edit')[0]);
        fireEvent.click(screen.getByTitle('Cancel'));
        expect(screen.queryByDisplayValue('Sender Corp')).not.toBeInTheDocument();
        expect(screen.getByText('Sender Corp')).toBeInTheDocument();
    });

    test('handles freight deletion with confirmation', async () => {
        await act(async () => { render(<ViewFreightPage />); });
        await waitFor(() => screen.getByText('Sender Corp'));
        (window.confirm as jest.Mock).mockReturnValueOnce(true);
        (global.fetch as jest.Mock).mockResolvedValueOnce({ ok: true, status: 200 });
        await act(async () => { fireEvent.click(screen.getAllByTitle('Delete')[0]); });
        expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining('/api/freight/1'), expect.objectContaining({ method: 'DELETE' }));
        expect(window.alert).toHaveBeenCalledWith('Freight deleted successfully!');
    });

    test('handles fetch error', async () => {
        (global.fetch as jest.Mock).mockRejectedValueOnce(new Error('Fetch Fail'));
        await act(async () => { render(<ViewFreightPage />); });
        await waitFor(() => expect(window.alert).toHaveBeenCalledWith('Failed to load freight data'));
    });

    test('handles update error response', async () => {
        (global.fetch as jest.Mock).mockImplementation((url) => {
            if (url.match(/\/api\/freight\/\d+$/)) return Promise.resolve({ ok: false, text: async () => 'Save Error' });
            return Promise.resolve({ ok: true, json: async () => ({ data: mockFreightData }) });
        });
        await act(async () => { render(<ViewFreightPage />); });
        await waitFor(() => screen.getByText('Sender Corp'));
        fireEvent.click(screen.getAllByTitle('Edit')[0]);
        await act(async () => { fireEvent.click(screen.getByTitle('Save')); });
        expect(window.alert).toHaveBeenCalledWith('Failed to update freight');
    });

    test('handles update exception', async () => {
        (global.fetch as jest.Mock).mockImplementation((url) => {
            if (url.match(/\/api\/freight\/\d+$/)) return Promise.reject(new Error('Update Network Crash'));
            return Promise.resolve({ ok: true, json: async () => ({ data: mockFreightData }) });
        });
        await act(async () => { render(<ViewFreightPage />); });
        await waitFor(() => screen.getByText('Sender Corp'));
        fireEvent.click(screen.getAllByTitle('Edit')[0]);
        await act(async () => { fireEvent.click(screen.getByTitle('Save')); });
        expect(window.alert).toHaveBeenCalledWith('Error updating freight');
    });

    test('handles delete error with JSON message', async () => {
        (global.fetch as jest.Mock).mockImplementation((url) => {
            if (url.match(/\/api\/freight\/\d+$/) && url.includes('DELETE')) return Promise.resolve({
                ok: false, status: 400,
                json: async () => ({ message: 'Cannot delete' })
            });
            return Promise.resolve({ ok: true, json: async () => ({ data: mockFreightData }) });
        });
        // Wait, fetch implementation above won't distinguish method easily if I just check URL.
        // Let's re-mock inside properly.
        global.fetch = jest.fn().mockImplementation((url, init) => {
            if (url.includes('/api/freight/1') && init?.method === 'DELETE') {
                return Promise.resolve({ ok: false, status: 400, json: async () => ({ message: 'Cannot delete' }) });
            }
            return Promise.resolve({ ok: true, json: async () => ({ data: mockFreightData }) });
        }) as any;

        await act(async () => { render(<ViewFreightPage />); });
        await waitFor(() => screen.getByText('Sender Corp'));
        fireEvent.click(screen.getAllByTitle('Delete')[0]);
        await waitFor(() => expect(window.alert).toHaveBeenCalledWith('Failed to delete freight: Cannot delete'));
    });

    test('handles delete server error (text fallthrough)', async () => {
        global.fetch = jest.fn().mockImplementation((url, init) => {
            if (url.includes('/api/freight/1') && init?.method === 'DELETE') {
                return Promise.resolve({ ok: false, status: 500, statusText: 'Internal Error', json: () => Promise.reject('Err') });
            }
            return Promise.resolve({ ok: true, json: async () => ({ data: mockFreightData }) });
        }) as any;

        await act(async () => { render(<ViewFreightPage />); });
        await waitFor(() => screen.getByText('Sender Corp'));
        fireEvent.click(screen.getAllByTitle('Delete')[0]);
        await waitFor(() => expect(window.alert).toHaveBeenCalledWith('Failed to delete freight: Server error: 500 Internal Error'));
    });

    test('handles delete network exception', async () => {
        global.fetch = jest.fn().mockImplementation((url, init) => {
            if (url.includes('/api/freight/1') && init?.method === 'DELETE') {
                return Promise.reject(new Error('Network Crash'));
            }
            return Promise.resolve({ ok: true, json: async () => ({ data: mockFreightData }) });
        }) as any;
        await act(async () => { render(<ViewFreightPage />); });
        await waitFor(() => screen.getByText('Sender Corp'));
        fireEvent.click(screen.getAllByTitle('Delete')[0]);
        await waitFor(() => expect(window.alert).toHaveBeenCalledWith('Error deleting freight: Network Crash'));
    });
});
