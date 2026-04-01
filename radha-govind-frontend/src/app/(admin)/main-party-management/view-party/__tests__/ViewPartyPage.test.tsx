import React from 'react';
import { render, screen, waitFor, fireEvent, act } from '@testing-library/react';
import '@testing-library/jest-dom';

// All mocks declared separately at module level (not inside loop)
jest.mock('@/components/common/PageBreadCrumb', () => ({
    __esModule: true,
    default: ({ pageTitle }: { pageTitle: string }) => <h2>{pageTitle}</h2>,
}));
jest.mock('@/components/common/ComponentCard', () => ({
    __esModule: true,
    default: ({ title, children }: { title: string; children: React.ReactNode }) => (
        <div><h3>{title}</h3>{children}</div>
    ),
}));
jest.mock('@/components/ui/loader/Loader', () => ({
    __esModule: true,
    default: () => <div data-testid="loader">Loading...</div>,
}));
jest.mock('@/components/ui/button/Button', () => ({
    __esModule: true,
    default: ({ children, onClick, disabled, size, variant }: any) => (
        <button onClick={onClick} disabled={disabled}>{children}</button>
    ),
}));
jest.mock('@/components/form/input/InputField', () => ({
    __esModule: true,
    default: (props: React.InputHTMLAttributes<HTMLInputElement>) => <input {...props} />,
}));
jest.mock('@/components/common/ListSearch', () => ({
    __esModule: true,
    default: ({ value, onChange, placeholder }: any) => (
        <input value={value} onChange={(e: React.ChangeEvent<HTMLInputElement>) => onChange(e.target.value)} placeholder={placeholder} />
    ),
}));
jest.mock('@/icons', () => ({
    TrashBinIcon: () => <span>🗑</span>,
    PencilIcon: () => <span>✏</span>,
}));

import ViewPartyPage from '../page';

const mockPartyData = {
    data: [
        { id: 1, pname: 'Party A', bname: 'Biz A', city: 'City A', contactno: '111', email: 'a@a.com', partytype: 'Customer' },
        { id: 2, pname: 'Party B', bname: 'Biz B', city: 'City B', contactno: '222', email: 'b@b.com', partytype: 'Supplier' },
    ],
    totalCount: 150, // 2 pages
};

beforeEach(() => {
    window.alert = jest.fn();
    window.confirm = jest.fn().mockReturnValue(true);
    global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ data: [], totalCount: 0 }),
    }) as jest.Mock;
});

describe('View Party Page', () => {
    test('renders loading state', () => {
        global.fetch = jest.fn().mockReturnValue(new Promise(() => { })) as jest.Mock;
        render(<ViewPartyPage />);
        expect(screen.getByTestId('loader')).toBeInTheDocument();
    });

    test('renders View Party breadcrumb after load', async () => {
        render(<ViewPartyPage />);
        await waitFor(() => expect(screen.getAllByText('View Party').length).toBeGreaterThan(0));
    });

    test('renders Party List card', async () => {
        render(<ViewPartyPage />);
        await waitFor(() => expect(screen.getByText('Party List')).toBeInTheDocument());
    });

    test('shows empty message when no parties', async () => {
        render(<ViewPartyPage />);
        await waitFor(() => expect(screen.getByText('No parties match your search')).toBeInTheDocument());
    });

    test('renders party row data', async () => {
        (global.fetch as jest.Mock).mockResolvedValueOnce({
            ok: true,
            json: async () => ({
                data: [{
                    id: 1,
                    pname: 'Test Party',
                    bname: 'Test Biz',
                    city: 'Chennai',
                    contactno: '9999999999',
                    email: 'test@test.com',
                    partytype: 'Customer',
                }],
                totalCount: 1,
            }),
        });
        render(<ViewPartyPage />);
        await waitFor(() => expect(screen.getByText('Test Party')).toBeInTheDocument());
    });

    test('renders table headers', async () => {
        render(<ViewPartyPage />);
        await waitFor(() => {
            expect(screen.getByText('Party Name')).toBeInTheDocument();
            expect(screen.getByText('Contact')).toBeInTheDocument();
        });
    });

    test('handles pagination', async () => {
        global.fetch = jest.fn().mockResolvedValue({
            ok: true, json: async () => mockPartyData,
        }) as jest.Mock;
        render(<ViewPartyPage />);
        await waitFor(() => expect(screen.getByText('Party A')).toBeInTheDocument());

        expect(screen.getByText('Page 1 of 2')).toBeInTheDocument();
        const nextBtn = screen.getByText('Next');

        await act(async () => { fireEvent.click(nextBtn); });
        expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining('page=2'));
        expect(screen.getByText('Page 2 of 2')).toBeInTheDocument();

        const prevBtn = screen.getByText('Previous');
        await act(async () => { fireEvent.click(prevBtn); });
        expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining('page=1'));
    });

    test('handles search filtering', async () => {
        global.fetch = jest.fn().mockResolvedValue({
            ok: true, json: async () => mockPartyData,
        }) as jest.Mock;
        render(<ViewPartyPage />);
        await waitFor(() => expect(screen.getByText('Party A')).toBeInTheDocument());

        const searchInput = screen.getByPlaceholderText(/Search parties/i);
        act(() => { fireEvent.change(searchInput, { target: { value: 'City B' } }); });

        expect(screen.queryByText('Party A')).not.toBeInTheDocument();
        expect(screen.getByText('Party B')).toBeInTheDocument();

        act(() => { fireEvent.change(searchInput, { target: { value: 'Nonexistent' } }); });
        expect(screen.getByText('No parties match your search')).toBeInTheDocument();
    });

    test('handles edit cancel', async () => {
        global.fetch = jest.fn().mockResolvedValue({
            ok: true, json: async () => mockPartyData,
        }) as jest.Mock;
        render(<ViewPartyPage />);
        await waitFor(() => expect(screen.getByText('Party A')).toBeInTheDocument());

        const editBtns = screen.getAllByTitle('Edit');
        act(() => { fireEvent.click(editBtns[0]); });

        expect(screen.getByDisplayValue('Party A')).toBeInTheDocument();

        act(() => { fireEvent.click(screen.getByText('Cancel')); });
        expect(screen.queryByDisplayValue('Party A')).not.toBeInTheDocument();
        expect(screen.getByText('Party A')).toBeInTheDocument();
    });

    test('handles edit save success', async () => {
        global.fetch = jest.fn().mockResolvedValue({
            ok: true, json: async () => mockPartyData,
        }) as jest.Mock;
        render(<ViewPartyPage />);
        await waitFor(() => expect(screen.getByText('Party A')).toBeInTheDocument());

        act(() => { fireEvent.click(screen.getAllByTitle('Edit')[0]); });

        const nameInput = document.querySelector('input[name="pname"]') as HTMLInputElement;
        act(() => { fireEvent.change(nameInput, { target: { name: 'pname', value: 'Updated Party' } }); });

        (global.fetch as jest.Mock).mockResolvedValueOnce({ ok: true });

        await act(async () => { fireEvent.click(screen.getByText('Save')); });

        expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining('/party/1'), expect.objectContaining({ method: 'PUT' }));
        expect(window.alert).toHaveBeenCalledWith('Party updated successfully!');
    });

    test('handles edit save error response', async () => {
        global.fetch = jest.fn().mockResolvedValue({
            ok: true, json: async () => mockPartyData,
        }) as jest.Mock;
        render(<ViewPartyPage />);
        await waitFor(() => expect(screen.getByText('Party A')).toBeInTheDocument());

        act(() => { fireEvent.click(screen.getAllByTitle('Edit')[0]); });

        (global.fetch as jest.Mock).mockResolvedValueOnce({ ok: false });
        await act(async () => { fireEvent.click(screen.getByText('Save')); });

        expect(window.alert).toHaveBeenCalledWith('Failed to update party');
    });

    test('handles edit save exception', async () => {
        const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => { });
        global.fetch = jest.fn().mockResolvedValue({
            ok: true, json: async () => mockPartyData,
        }) as jest.Mock;
        render(<ViewPartyPage />);
        await waitFor(() => expect(screen.getByText('Party A')).toBeInTheDocument());

        act(() => { fireEvent.click(screen.getAllByTitle('Edit')[0]); });

        (global.fetch as jest.Mock).mockRejectedValueOnce(new Error('Crash'));
        await act(async () => { fireEvent.click(screen.getByText('Save')); });

        expect(window.alert).toHaveBeenCalledWith('Error updating party');
        errorSpy.mockRestore();
    });

    test('handles delete success', async () => {
        global.fetch = jest.fn().mockResolvedValue({
            ok: true, json: async () => mockPartyData,
        }) as jest.Mock;
        render(<ViewPartyPage />);
        await waitFor(() => expect(screen.getByText('Party A')).toBeInTheDocument());

        (global.fetch as jest.Mock).mockResolvedValueOnce({ ok: true, status: 200 });
        await act(async () => { fireEvent.click(screen.getAllByTitle('Delete')[0]); });

        expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining('/party/1'), expect.objectContaining({ method: 'DELETE' }));
        expect(window.alert).toHaveBeenCalledWith('Party deleted successfully!');
    });

    test('handles delete error response', async () => {
        const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => { });
        global.fetch = jest.fn().mockResolvedValue({
            ok: true, json: async () => mockPartyData,
        }) as jest.Mock;
        render(<ViewPartyPage />);
        await waitFor(() => expect(screen.getByText('Party A')).toBeInTheDocument());

        (global.fetch as jest.Mock).mockResolvedValueOnce({ ok: false, text: async () => 'err' });
        await act(async () => { fireEvent.click(screen.getAllByTitle('Delete')[0]); });

        expect(window.alert).toHaveBeenCalledWith('Failed to delete party');
        errorSpy.mockRestore();
    });

    test('handles delete exception', async () => {
        const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => { });
        global.fetch = jest.fn().mockResolvedValue({
            ok: true, json: async () => mockPartyData,
        }) as jest.Mock;
        render(<ViewPartyPage />);
        await waitFor(() => expect(screen.getByText('Party A')).toBeInTheDocument());

        (global.fetch as jest.Mock).mockRejectedValueOnce(new Error('Crash'));
        await act(async () => { fireEvent.click(screen.getAllByTitle('Delete')[0]); });

        expect(window.alert).toHaveBeenCalledWith('Error deleting party');
        errorSpy.mockRestore();
    });

    test('handles fetch parties exception', async () => {
        const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => { });
        global.fetch = jest.fn().mockRejectedValueOnce(new Error('Network error'));
        render(<ViewPartyPage />);
        await waitFor(() => expect(window.alert).toHaveBeenCalledWith('Failed to load parties'));
        errorSpy.mockRestore();
    });
});
