import React from 'react';
import { render, screen, waitFor, fireEvent, act } from '@testing-library/react';
import '@testing-library/jest-dom';

jest.mock('@/components/common/PageBreadCrumb', () => ({ __esModule: true, default: ({ pageTitle }: any) => <h2>{pageTitle}</h2> }));
jest.mock('@/components/common/ComponentCard', () => ({ __esModule: true, default: ({ title, children }: any) => <div><h3>{title}</h3>{children}</div> }));
jest.mock('@/components/ui/loader/Loader', () => ({ __esModule: true, default: () => <div data-testid="loader">Loading...</div> }));
jest.mock('@/components/common/ListSearch', () => ({ __esModule: true, default: ({ value, onChange, placeholder }: any) => <input data-testid="list-search" value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} /> }));
jest.mock('@/components/form/input/InputField', () => ({ __esModule: true, default: (props: any) => <input {...props} /> }));
jest.mock('@/icons', () => ({ TrashBinIcon: () => <span>🗑</span>, PencilIcon: () => <span>✏</span>, CheckLineIcon: () => <span>✓</span>, CloseLineIcon: () => <span>✗</span> }));

import ViewTransportPage from '../page';

const mockTransports = [
    { id: 1, tname: 'Transport A', tnickname: 'Nick A', city: 'Chennai', state: 'TN', hname: 'John', mobile: '9999', lorrytype: 'Open', loadings: 'Steel', destinations: 'Bangalore' },
    { id: 2, tname: 'Transport B', tnickname: 'Nick B', city: 'Bangalore', state: 'KA', hname: 'Jane', mobile: '8888', lorrytype: 'Closed', loadings: 'Cement', destinations: 'Chennai' }
];

beforeEach(() => {
    jest.clearAllMocks();
    window.alert = jest.fn();
    window.confirm = jest.fn().mockReturnValue(true);
    jest.spyOn(console, 'error').mockImplementation(() => { });

    global.fetch = jest.fn().mockImplementation((url, init) => {
        if (url.includes('/api/transport')) {
            if (init?.method === 'PUT' || init?.method === 'DELETE') {
                return Promise.resolve({ ok: true, status: 200, json: async () => ({}) });
            }
            return Promise.resolve({ ok: true, json: async () => ({ data: mockTransports }) });
        }
        return Promise.resolve({ ok: true, json: async () => ({}) });
    }) as any;
});

afterEach(() => {
    (console.error as jest.Mock).mockRestore();
});

describe('View Transport Page', () => {
    test('renders loading state initially', () => {
        global.fetch = jest.fn().mockReturnValue(new Promise(() => { })) as jest.Mock;
        render(<ViewTransportPage />);
        expect(screen.getByText('View Transport')).toBeInTheDocument();
        expect(screen.getByTestId('loader')).toBeInTheDocument();
    });

    test('renders transport data and handles search filtering', async () => {
        await act(async () => { render(<ViewTransportPage />); });
        await waitFor(() => expect(screen.getByText('Transport A')).toBeInTheDocument());
        expect(screen.getByText('Transport B')).toBeInTheDocument();

        const searchInput = screen.getByTestId('list-search');
        fireEvent.change(searchInput, { target: { value: 'Transport A' } });
        expect(screen.getByText('Transport A')).toBeInTheDocument();
        expect(screen.queryByText('Transport B')).not.toBeInTheDocument();

        fireEvent.change(searchInput, { target: { value: 'NonExistent' } });
        expect(screen.getByText('No transports match your search')).toBeInTheDocument();
    });

    test('handles inline editing, input changes, and saving', async () => {
        await act(async () => { render(<ViewTransportPage />); });
        await waitFor(() => screen.getByText('Transport A'));

        fireEvent.click(screen.getAllByTitle('Edit')[0]);
        const nameInput = screen.getByDisplayValue('Transport A');
        fireEvent.change(nameInput, { target: { name: 'tname', value: 'Updated Transport' } });

        await act(async () => { fireEvent.click(screen.getByTitle('Save')); });

        expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining('/api/transport/1'), expect.objectContaining({ method: 'PUT' }));
        expect(window.alert).toHaveBeenCalledWith('Transport updated successfully!');
    });

    test('handles editing cancel', async () => {
        await act(async () => { render(<ViewTransportPage />); });
        await waitFor(() => screen.getByText('Transport A'));
        fireEvent.click(screen.getAllByTitle('Edit')[0]);
        fireEvent.click(screen.getByTitle('Cancel'));
        expect(screen.queryByDisplayValue('Transport A')).not.toBeInTheDocument();
        expect(screen.getByText('Transport A')).toBeInTheDocument();
    });

    test('handles transport deletion with confirmation', async () => {
        await act(async () => { render(<ViewTransportPage />); });
        await waitFor(() => screen.getByText('Transport A'));

        (window.confirm as jest.Mock).mockReturnValueOnce(false);
        fireEvent.click(screen.getAllByTitle('Delete')[0]);
        expect(global.fetch).not.toHaveBeenCalledWith(expect.stringContaining('/api/transport/1'), expect.objectContaining({ method: 'DELETE' }));

        (window.confirm as jest.Mock).mockReturnValueOnce(true);
        await act(async () => { fireEvent.click(screen.getAllByTitle('Delete')[0]); });
        expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining('/api/transport/1'), expect.objectContaining({ method: 'DELETE' }));
        expect(window.alert).toHaveBeenCalledWith('Transport deleted successfully!');
    });

    test('handles fetch error', async () => {
        (global.fetch as jest.Mock).mockRejectedValueOnce(new Error('Fetch Fail'));
        await act(async () => { render(<ViewTransportPage />); });
        await waitFor(() => expect(window.alert).toHaveBeenCalledWith('Failed to load transports'));
    });

    test('handles update errors', async () => {
        await act(async () => { render(<ViewTransportPage />); });
        await waitFor(() => screen.getByText('Transport A'));
        fireEvent.click(screen.getAllByTitle('Edit')[0]);

        global.fetch = jest.fn().mockImplementation((url, init) => {
            if (init?.method === 'PUT') return Promise.resolve({ ok: false, text: async () => 'Err' });
            return Promise.resolve({ ok: true, json: async () => ({ data: mockTransports }) });
        }) as any;

        await act(async () => { fireEvent.click(screen.getByTitle('Save')); });
        expect(window.alert).toHaveBeenCalledWith('Failed to update transport');

        // Exception
        (global.fetch as jest.Mock).mockRejectedValueOnce(new Error('Crash'));
        await act(async () => { fireEvent.click(screen.getByTitle('Save')); });
        expect(window.alert).toHaveBeenCalledWith('Error updating transport');
    });

    test('handles delete errors', async () => {
        await act(async () => { render(<ViewTransportPage />); });
        await waitFor(() => screen.getByText('Transport A'));

        global.fetch = jest.fn().mockImplementation((url, init) => {
            if (init?.method === 'DELETE') return Promise.resolve({ ok: false, text: async () => 'Err' });
            return Promise.resolve({ ok: true, json: async () => ({ data: mockTransports }) });
        }) as any;

        fireEvent.click(screen.getAllByTitle('Delete')[0]);
        await waitFor(() => expect(window.alert).toHaveBeenCalledWith('Failed to delete transport'));

        // Exception
        global.fetch = jest.fn().mockImplementation((url, init) => {
            if (init?.method === 'DELETE') return Promise.reject(new Error('Crash'));
            return Promise.resolve({ ok: true, json: async () => ({ data: mockTransports }) });
        }) as any;
        fireEvent.click(screen.getAllByTitle('Delete')[0]);
        await waitFor(() => expect(window.alert).toHaveBeenCalledWith('Error deleting transport'));
    });
});
