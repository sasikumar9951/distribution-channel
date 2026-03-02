import React from 'react';
import { render, screen, waitFor, fireEvent, act } from '@testing-library/react';
import '@testing-library/jest-dom';

jest.mock('@/components/common/PageBreadCrumb', () => ({ __esModule: true, default: ({ pageTitle }: any) => <h2>{pageTitle}</h2> }));
jest.mock('@/components/common/ComponentCard', () => ({ __esModule: true, default: ({ title, children }: any) => <div><h3>{title}</h3>{children}</div> }));
jest.mock('@/components/ui/button/Button', () => ({ __esModule: true, default: ({ children, onClick, disabled }: any) => <button onClick={onClick} disabled={disabled}>{children}</button> }));
jest.mock('@/components/form/input/InputField', () => ({ __esModule: true, default: (props: any) => <input {...props} /> }));
jest.mock('@/components/common/ListSearch', () => ({ __esModule: true, default: ({ value, onChange, placeholder }: any) => <input data-testid="list-search" value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} /> }));
jest.mock('@/icons', () => ({ TrashBinIcon: () => <span>🗑</span>, PencilIcon: () => <span>✏</span>, CheckLineIcon: () => <span>✓</span>, CloseLineIcon: () => <span>✗</span> }));

import ViewLocationPage from '../page';

const mockPlants = [
    { id: 1, name: 'Plant A', party: 'Party X', gstNo: 'GST01', location: 'Chennai', address: '123 Street', 'Handler Name': 'John', 'Handler Mobile': '9999', 'Handler E-Mail': 'john@x.com' },
    { id: 2, name: 'Plant B', party: 'Party Y', gstNo: 'GST02', location: 'Bangalore', address: '456 Avenue', 'Handler Name': 'Jane', 'Handler Mobile': '8888', 'Handler E-Mail': 'jane@y.com' }
];

beforeEach(() => {
    jest.clearAllMocks();
    window.alert = jest.fn();
    window.confirm = jest.fn().mockReturnValue(true);
    jest.spyOn(console, 'error').mockImplementation(() => { });
    jest.spyOn(console, 'warn').mockImplementation(() => { });

    global.fetch = jest.fn().mockImplementation((url, init) => {
        if (url.includes('/api/plant')) {
            if (init?.method === 'PUT' || init?.method === 'DELETE') {
                return Promise.resolve({ ok: true, status: 200, json: async () => ({}) });
            }
            return Promise.resolve({ ok: true, json: async () => ({ data: mockPlants, totalCount: 2 }) });
        }
        return Promise.resolve({ ok: true, json: async () => ({}) });
    }) as any;
});

afterEach(() => {
    (console.error as jest.Mock).mockRestore();
    (console.warn as jest.Mock).mockRestore();
});

describe('View Location Page', () => {
    test('shows loading state initially', () => {
        global.fetch = jest.fn().mockReturnValue(new Promise(() => { })) as jest.Mock;
        render(<ViewLocationPage />);
        expect(screen.getByText('Loading data...')).toBeInTheDocument();
    });

    test('renders plant data and handles search filtering', async () => {
        await act(async () => { render(<ViewLocationPage />); });
        await waitFor(() => expect(screen.getByText('Plant A')).toBeInTheDocument());
        expect(screen.getByText('Plant B')).toBeInTheDocument();

        const searchInput = screen.getByTestId('list-search');
        fireEvent.change(searchInput, { target: { value: 'Plant A' } });
        expect(screen.getByText('Plant A')).toBeInTheDocument();
        expect(screen.queryByText('Plant B')).not.toBeInTheDocument();

        fireEvent.change(searchInput, { target: { value: 'NonExistent' } });
        expect(screen.getByText('No plants found')).toBeInTheDocument();
    });

    test('handles inline editing, input changes, and saving', async () => {
        await act(async () => { render(<ViewLocationPage />); });
        await waitFor(() => screen.getByText('Plant A'));

        fireEvent.click(screen.getAllByTitle('Edit')[0]);
        const nameInput = screen.getByDisplayValue('Plant A');
        fireEvent.change(nameInput, { target: { name: 'name', value: 'Updated Plant' } });

        await act(async () => { fireEvent.click(screen.getByTitle('Save')); });

        expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining('/api/plant/1'), expect.objectContaining({ method: 'PUT' }));
        expect(window.alert).toHaveBeenCalledWith('Plant updated successfully!');
    });

    test('handles editing cancel', async () => {
        await act(async () => { render(<ViewLocationPage />); });
        await waitFor(() => screen.getByText('Plant A'));
        fireEvent.click(screen.getAllByTitle('Edit')[0]);
        fireEvent.click(screen.getByTitle('Cancel'));
        expect(screen.queryByDisplayValue('Plant A')).not.toBeInTheDocument();
        expect(screen.getByText('Plant A')).toBeInTheDocument();
    });

    test('handles plant deletion with confirmation', async () => {
        await act(async () => { render(<ViewLocationPage />); });
        await waitFor(() => screen.getByText('Plant A'));

        (window.confirm as jest.Mock).mockReturnValueOnce(false);
        fireEvent.click(screen.getAllByTitle('Delete')[0]);
        expect(global.fetch).not.toHaveBeenCalledWith(expect.stringContaining('/api/plant/1'), expect.objectContaining({ method: 'DELETE' }));

        (window.confirm as jest.Mock).mockReturnValueOnce(true);
        await act(async () => { fireEvent.click(screen.getAllByTitle('Delete')[0]); });
        expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining('/api/plant/1'), expect.objectContaining({ method: 'DELETE' }));
        expect(window.alert).toHaveBeenCalledWith('Plant deleted successfully!');
    });

    test('handles pagination', async () => {
        global.fetch = jest.fn().mockResolvedValue({
            ok: true,
            json: async () => ({ data: mockPlants, totalCount: 205 }) // 3 pages (205/100)
        }) as any;

        await act(async () => { render(<ViewLocationPage />); });
        await waitFor(() => screen.getByText('Page 1 of 3'));

        const nextBtn = screen.getByText('Next');
        await act(async () => { fireEvent.click(nextBtn); });
        expect(screen.getByText('Page 2 of 3')).toBeInTheDocument();

        const prevBtn = screen.getByText('Previous');
        await act(async () => { fireEvent.click(prevBtn); });
        expect(screen.getByText('Page 1 of 3')).toBeInTheDocument();
    });

    test('handles fetch errors', async () => {
        // Response with error message
        global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ message: 'API Error' }) }) as any;
        await act(async () => { render(<ViewLocationPage />); });
        await waitFor(() => expect(console.error).toHaveBeenCalledWith('API Error:', 'API Error'));

        // Network reject
        (global.fetch as jest.Mock).mockRejectedValueOnce(new Error('Network Fail'));
        await act(async () => { render(<ViewLocationPage />); });
        await waitFor(() => expect(console.error).toHaveBeenCalledWith('Fetch Error:', expect.any(Error)));
    });

    test('handles update error', async () => {
        await act(async () => { render(<ViewLocationPage />); });
        await waitFor(() => screen.getByText('Plant A'));
        fireEvent.click(screen.getAllByTitle('Edit')[0]);

        global.fetch = jest.fn().mockImplementation((url, init) => {
            if (init?.method === 'PUT') return Promise.resolve({ ok: false, text: async () => 'Err' });
            return Promise.resolve({ ok: true, json: async () => ({ data: mockPlants, totalCount: 2 }) });
        }) as any;

        await act(async () => { fireEvent.click(screen.getByTitle('Save')); });
        expect(window.alert).toHaveBeenCalledWith('Failed to update plant');

        // Exception
        (global.fetch as jest.Mock).mockRejectedValueOnce(new Error('Crash'));
        await act(async () => { fireEvent.click(screen.getByTitle('Save')); });
        expect(window.alert).toHaveBeenCalledWith('Error updating plant');
    });

    test('handles delete error scenarios', async () => {
        await act(async () => { render(<ViewLocationPage />); });
        await waitFor(() => screen.getByText('Plant A'));

        // JSON message error
        global.fetch = jest.fn().mockImplementation((url, init) => {
            if (init?.method === 'DELETE') return Promise.resolve({ ok: false, status: 400, json: async () => ({ error: 'In use' }) });
            return Promise.resolve({ ok: true, json: async () => ({ data: mockPlants, totalCount: 2 }) });
        }) as any;
        fireEvent.click(screen.getAllByTitle('Delete')[0]);
        await waitFor(() => expect(window.alert).toHaveBeenCalledWith('Delete failed: In use'));

        // Server status error (non-JSON)
        global.fetch = jest.fn().mockImplementation((url, init) => {
            if (init?.method === 'DELETE') return Promise.resolve({ ok: false, status: 500, statusText: 'Internal Error', json: () => Promise.reject('No JSON') });
            return Promise.resolve({ ok: true, json: async () => ({ data: mockPlants, totalCount: 2 }) });
        }) as any;
        fireEvent.click(screen.getAllByTitle('Delete')[0]);
        await waitFor(() => expect(window.alert).toHaveBeenCalledWith('Delete failed: Server error: 500 Internal Error'));

        // Network exception
        global.fetch = jest.fn().mockImplementation((url, init) => {
            if (init?.method === 'DELETE') return Promise.reject(new Error('Network Crash'));
            return Promise.resolve({ ok: true, json: async () => ({ data: mockPlants, totalCount: 2 }) });
        }) as any;
        fireEvent.click(screen.getAllByTitle('Delete')[0]);
        await waitFor(() => expect(window.alert).toHaveBeenCalledWith('Delete failed: Network Crash'));
    });
});
