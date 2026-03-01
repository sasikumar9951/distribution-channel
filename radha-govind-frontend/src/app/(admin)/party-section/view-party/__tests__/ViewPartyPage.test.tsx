import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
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
});
