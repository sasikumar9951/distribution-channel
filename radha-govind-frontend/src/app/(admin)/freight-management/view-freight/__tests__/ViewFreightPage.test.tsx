import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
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
        <input value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} />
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

beforeEach(() => {
    window.confirm = jest.fn().mockReturnValue(true);
    window.alert = jest.fn();
    global.fetch = jest.fn().mockResolvedValue({
        ok: true, json: async () => ({ data: [] }),
    }) as jest.Mock;
});

describe('View Freight Page', () => {
    test('renders loading state initially', () => {
        global.fetch = jest.fn().mockReturnValue(new Promise(() => { })) as jest.Mock;
        render(<ViewFreightPage />);
        expect(screen.getByText('View Freight')).toBeInTheDocument();
        expect(screen.getByTestId('loader')).toBeInTheDocument();
    });

    test('renders page title after load', async () => {
        render(<ViewFreightPage />);
        await waitFor(() => expect(screen.getAllByText('View Freight').length).toBeGreaterThan(0));
    });

    test('renders Freight List card', async () => {
        render(<ViewFreightPage />);
        await waitFor(() => expect(screen.getByText('Freight List')).toBeInTheDocument());
    });

    test('shows no freight records when empty', async () => {
        render(<ViewFreightPage />);
        await waitFor(() => expect(screen.getByText('No freight records found')).toBeInTheDocument());
    });

    test('renders search box', async () => {
        render(<ViewFreightPage />);
        await waitFor(() => {
            expect(screen.getByPlaceholderText('Search freight (party, transport, items)')).toBeInTheDocument();
        });
    });

    test('renders freight data in table', async () => {
        (global.fetch as jest.Mock).mockResolvedValueOnce({
            ok: true,
            json: async () => ({
                data: [{
                    id: 1, fDate: new Date().toISOString(),
                    fromParty: 'Sender Corp', toParty: 'Receiver Ltd',
                    transportName: 'Fast Truck', items: 'Steel', itemsQty: '10', pmt: '5000',
                }],
            }),
        });
        render(<ViewFreightPage />);
        await waitFor(() => expect(screen.getByText('Sender Corp')).toBeInTheDocument());
        expect(screen.getByText('Receiver Ltd')).toBeInTheDocument();
    });
});
