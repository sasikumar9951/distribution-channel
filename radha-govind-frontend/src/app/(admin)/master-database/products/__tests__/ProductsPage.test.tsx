import React from 'react';
import { render, screen, waitFor, fireEvent, act } from '@testing-library/react';
import '@testing-library/jest-dom';

const mockPush = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: mockPush }) }));

jest.mock('@/components/common/PageBreadCrumb', () => ({
    __esModule: true, default: ({ pageTitle }: any) => <h2>{pageTitle}</h2>,
}));
jest.mock('@/components/common/ComponentCard', () => ({
    __esModule: true, default: ({ title, children }: any) => <div><h3>{title}</h3>{children}</div>,
}));
jest.mock('@/components/ui/loader/Loader', () => ({
    __esModule: true, default: () => <div data-testid="loader">Loading...</div>,
}));
jest.mock('@/components/ui/button/Button', () => ({
    __esModule: true, default: ({ children, onClick, disabled, type, size, variant }: any) => (
        <button onClick={onClick} disabled={disabled} type={type || 'button'}>{children}</button>
    ),
}));
jest.mock('@/icons', () => ({
    PlusIcon: () => <span>+</span>,
    TrashBinIcon: () => <span>🗑</span>,
    DownloadIcon: () => <span>⬇</span>,
}));
jest.mock('@/components/ui/modal', () => ({
    Modal: ({ isOpen, children, onClose }: any) => isOpen ? (
        <div data-testid="modal">
            <button data-testid="modal-close" onClick={onClose}>Close Modal</button>
            {children}
        </div>
    ) : null,
}));
jest.mock('@/components/form/Label', () => ({
    __esModule: true, default: ({ children }: any) => <label>{children}</label>,
}));
jest.mock('@/components/form/input/InputField', () => ({
    __esModule: true, default: (props: any) => <input {...props} />,
}));

import ProductsPage from '../page';

const mockFetchResponse = (data: any, ok = true) => Promise.resolve({
    ok,
    status: ok ? 200 : 500,
    json: async () => data,
    blob: async () => new Blob(['mock data'], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
});

beforeEach(() => {
    jest.clearAllMocks();
    window.confirm = jest.fn().mockReturnValue(true);
    window.alert = jest.fn();
    window.URL.createObjectURL = jest.fn().mockReturnValue('blob:url');
    window.URL.revokeObjectURL = jest.fn();

    jest.spyOn(console, 'error').mockImplementation(() => { });

    global.fetch = jest.fn().mockImplementation((url) => {
        if (url.includes('/api/products?')) return mockFetchResponse({ data: [], totalPages: 1, totalCount: 0 });
        if (url.includes('/api/products/send-daily-rates')) return mockFetchResponse({ message: 'Rates sent' });
        if (url.includes('/api/products/export')) return mockFetchResponse({});
        return mockFetchResponse({});
    }) as jest.Mock;
});

afterEach(() => {
    (console.error as jest.Mock).mockRestore();
});

describe('Products Page', () => {
    test('renders basics and shows empty state', async () => {
        await act(async () => { render(<ProductsPage />); });
        expect(screen.getByText('Product Master Data')).toBeInTheDocument();
        expect(screen.getByText('No products found')).toBeInTheDocument();
    });

    test('renders products and handles pagination', async () => {
        (global.fetch as jest.Mock).mockImplementation((url) => {
            if (url.includes('page=1')) return mockFetchResponse({
                data: [{ id: 1, name: 'Prod 1', status: 'Active' }],
                totalPages: 2, totalCount: 15
            });
            if (url.includes('page=2')) return mockFetchResponse({
                data: [{ id: 2, name: 'Prod 2', status: 'Inactive' }],
                totalPages: 2, totalCount: 15
            });
            return mockFetchResponse({ data: [] });
        });

        await act(async () => { render(<ProductsPage />); });
        await waitFor(() => expect(screen.getByText('Prod 1')).toBeInTheDocument());

        const nextBtn = screen.getByText('Next');
        await act(async () => { fireEvent.click(nextBtn); });
        await waitFor(() => expect(screen.getByText('Prod 2')).toBeInTheDocument());

        const prevBtn = screen.getByText('Previous');
        await act(async () => { fireEvent.click(prevBtn); });
        await waitFor(() => expect(screen.getByText('Prod 1')).toBeInTheDocument());

        // Page number click
        const page2Btn = screen.getByText('2');
        await act(async () => { fireEvent.click(page2Btn); });
        await waitFor(() => expect(screen.getByText('Prod 2')).toBeInTheDocument());
    });

    test('handles product detailed view and attachment deletion', async () => {
        (global.fetch as jest.Mock).mockImplementation((url) => {
            if (url.includes('/api/products?')) return mockFetchResponse({ data: [{ id: 1, name: 'Prod 1', status: 'Active' }], totalPages: 1 });
            if (url.match(/\/api\/products\/1$/)) return mockFetchResponse({
                product: { id: 1, name: 'Prod 1', description: 'Desc', parameters: { color: 'red' } },
                attachments: [{ id: 10, file_name: 'file.pdf', file_size: 1024 }]
            });
            return mockFetchResponse({});
        });

        await act(async () => { render(<ProductsPage />); });
        await waitFor(() => screen.getByText('Prod 1'));

        fireEvent.click(screen.getByText('View'));
        await waitFor(() => expect(screen.getByText('Desc')).toBeInTheDocument());
        expect(screen.getByText('file.pdf')).toBeInTheDocument();

        // Delete attachment
        const deleteBtns = screen.getAllByTitle('Delete');
        fireEvent.click(deleteBtns[1]); // The one in modal

        await waitFor(() => expect(window.confirm).toHaveBeenCalledWith('Delete this attachment?'));
        expect(window.alert).toHaveBeenCalledWith('Attachment deleted');

        // Modal close
        fireEvent.click(screen.getAllByTestId('modal-close')[0]);
        expect(screen.queryByText('Desc')).not.toBeInTheDocument();
    });

    test('handles product creation with files and field changes', async () => {
        await act(async () => { render(<ProductsPage />); });
        fireEvent.click(screen.getByText('Add Product'));

        fireEvent.change(screen.getByPlaceholderText('e.g. Widget A'), { target: { value: 'New Test Product' } });
        fireEvent.change(screen.getByPlaceholderText('Common name'), { target: { value: 'Famous PA' } });
        fireEvent.change(screen.getByPlaceholderText('e.g. Premium, Standard'), { target: { value: 'Grade A' } });
        fireEvent.change(screen.getByPlaceholderText('Product details...'), { target: { value: 'Description text' } });
        fireEvent.change(screen.getByPlaceholderText(/{"key": "value"/), { target: { value: '{"p":1}' } });

        // Select status
        const statusSelect = screen.getByRole('combobox');
        fireEvent.change(statusSelect, { target: { value: 'Inactive' } });

        // Add dates
        const dateInputs = screen.getAllByRole('textbox').filter(i => (i as any).type === 'date');
        // Actually our mock Input is <input {...props} /> but usually role won't be textbox for date. 
        // Let's use placeholder if any or just all inputs.
        const allInputs = document.querySelectorAll('input');
        const dateInputFrom = Array.from(allInputs).find(i => i.type === 'date') as HTMLInputElement;
        fireEvent.change(dateInputFrom, { target: { value: '2023-01-01' } });

        // Find file input
        const file = new File(['hello'], 'hello.png', { type: 'image/png' });
        const attachmentsInput = Array.from(allInputs).find(i => (i as HTMLInputElement).multiple) as HTMLInputElement;
        fireEvent.change(attachmentsInput, { target: { files: [file] } });

        fireEvent.click(screen.getByText('Create Product'));

        await waitFor(() => expect(window.alert).toHaveBeenCalledWith('Product created successfully!'));

        // Test submit without name
        fireEvent.click(screen.getByText('Add Product'));
        fireEvent.change(screen.getByPlaceholderText('e.g. Widget A'), { target: { value: '' } });
        fireEvent.click(screen.getByText('Create Product'));
        expect(window.alert).toHaveBeenCalledWith('Product name is required');
    });

    test('handles product deletion and confirm cancel', async () => {
        (global.fetch as jest.Mock).mockImplementation((url) => {
            if (url.includes('/api/products?')) return mockFetchResponse({ data: [{ id: 1, name: 'Prod 1' }] });
            return mockFetchResponse({});
        });

        await act(async () => { render(<ProductsPage />); });
        await waitFor(() => screen.getByText('Prod 1'));

        // Cancel deletion
        (window.confirm as jest.Mock).mockReturnValueOnce(false);
        fireEvent.click(screen.getByTitle('Delete'));
        expect(global.fetch).not.toHaveBeenCalledWith(expect.stringContaining('/api/products/1'), { method: 'DELETE' });

        // Confirm deletion
        (window.confirm as jest.Mock).mockReturnValueOnce(true);
        fireEvent.click(screen.getByTitle('Delete'));
        await waitFor(() => expect(window.alert).toHaveBeenCalledWith('Product deleted'));
    });

    test('handles Excel upload errors', async () => {
        await act(async () => { render(<ProductsPage />); });

        const uploadInput = document.getElementById('excel-upload') as HTMLInputElement;
        const file = new File(['content'], 'test.xlsx', { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });

        // Upload failure response
        (global.fetch as jest.Mock).mockResolvedValueOnce({
            ok: false,
            json: async () => ({ error: 'Invalid file format' })
        });
        fireEvent.change(uploadInput, { target: { files: [file] } });
        await waitFor(() => expect(window.alert).toHaveBeenCalledWith('Upload failed: Invalid file format'));

        // Upload API exception
        (global.fetch as jest.Mock).mockRejectedValueOnce(new Error('Network error'));
        fireEvent.change(uploadInput, { target: { files: [file] } });
        await waitFor(() => expect(window.alert).toHaveBeenCalledWith('Error uploading file'));
    });

    test('handles daily rates error response', async () => {
        await act(async () => { render(<ProductsPage />); });

        (global.fetch as jest.Mock).mockResolvedValueOnce({
            ok: false,
            json: async () => ({ error: 'Server busy' })
        });
        fireEvent.click(screen.getByText(/Send Daily Rates/));
        await waitFor(() => expect(window.alert).toHaveBeenCalledWith('Error: Server busy'));

        (global.fetch as jest.Mock).mockRejectedValueOnce(new Error('Failed'));
        fireEvent.click(screen.getByText(/Send Daily Rates/));
        await waitFor(() => expect(window.alert).toHaveBeenCalledWith('Error sending daily rates'));
    });

    test('handles Excel export failure', async () => {
        await act(async () => { render(<ProductsPage />); });

        (global.fetch as jest.Mock).mockResolvedValueOnce({
            ok: false,
            json: async () => ({ error: 'Export limit reached' })
        });
        fireEvent.click(screen.getByText('Export to Excel'));
        await waitFor(() => expect(window.alert).toHaveBeenCalledWith('Export failed: Export limit reached'));

        (global.fetch as jest.Mock).mockRejectedValueOnce(new Error('Err'));
        fireEvent.click(screen.getByText('Export to Excel'));
        await waitFor(() => expect(window.alert).toHaveBeenCalledWith('Export failed'));
    });

    test('handles detail fetch and attachment delete errors', async () => {
        (global.fetch as jest.Mock).mockImplementation((url) => {
            if (url.includes('/api/products?')) return mockFetchResponse({ data: [{ id: 1, name: 'P1' }] });
            if (url.match(/\/api\/products\/1$/)) return Promise.reject(new Error('Detail fail'));
            return mockFetchResponse({});
        });

        await act(async () => { render(<ProductsPage />); });
        await waitFor(() => screen.getByText('P1'));
        fireEvent.click(screen.getByText('View'));
        await waitFor(() => expect(console.error).toHaveBeenCalled());

        // Re-mock for attachment delete error
        (global.fetch as jest.Mock).mockImplementation((url) => {
            if (url.includes('/api/products/1/attachments/10')) return Promise.reject(new Error('Delete fail'));
            if (url.match(/\/api\/products\/1$/)) return mockFetchResponse({
                product: { id: 1, name: 'P1' },
                attachments: [{ id: 10, file_name: 'f.txt', file_size: 10 }]
            });
            return mockFetchResponse({ data: [{ id: 1, name: 'P1' }] });
        });
        fireEvent.click(screen.getByText('View'));
        await waitFor(() => screen.getByText('f.txt'));
        const deleteBtns = screen.getAllByTitle('Delete');
        fireEvent.click(deleteBtns[1]);
        await waitFor(() => expect(console.error).toHaveBeenCalled());
    });
});
