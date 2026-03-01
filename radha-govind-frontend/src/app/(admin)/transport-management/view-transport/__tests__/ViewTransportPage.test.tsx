import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';

jest.mock('@/components/common/PageBreadCrumb', () => ({ __esModule: true, default: ({ pageTitle }: any) => <h2>{pageTitle}</h2> }));
jest.mock('@/components/common/ComponentCard', () => ({ __esModule: true, default: ({ title, children }: any) => <div><h3>{title}</h3>{children}</div> }));
jest.mock('@/components/ui/loader/Loader', () => ({ __esModule: true, default: () => <div data-testid="loader">Loading...</div> }));
jest.mock('@/components/form/input/InputField', () => ({ __esModule: true, default: (props: any) => <input {...props} /> }));
jest.mock('@/components/common/ListSearch', () => ({ __esModule: true, default: ({ value, onChange, placeholder }: any) => <input value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} /> }));
jest.mock('@/icons', () => ({ PencilIcon: () => <span>✏</span>, CheckLineIcon: () => <span>✓</span>, CloseLineIcon: () => <span>✗</span>, TrashBinIcon: () => <span>🗑</span> }));

import ViewTransportPage from '../page';

beforeEach(() => {
    window.alert = jest.fn();
    window.confirm = jest.fn().mockReturnValue(true);
    global.fetch = jest.fn().mockResolvedValue({
        ok: true, json: async () => ({ data: [] }),
    }) as jest.Mock;
});

describe('View Transport Page', () => {
    test('renders loading state', () => {
        global.fetch = jest.fn().mockReturnValue(new Promise(() => { })) as jest.Mock;
        render(<ViewTransportPage />);
        expect(screen.getByTestId('loader')).toBeInTheDocument();
    });

    test('renders page title after load', async () => {
        render(<ViewTransportPage />);
        await waitFor(() => expect(screen.getAllByText('View Transport').length).toBeGreaterThan(0));
    });

    test('renders Transport List card', async () => {
        render(<ViewTransportPage />);
        await waitFor(() => expect(screen.getByText('Transport List')).toBeInTheDocument());
    });

    test('shows empty message', async () => {
        render(<ViewTransportPage />);
        await waitFor(() => expect(screen.getByText('No transports match your search')).toBeInTheDocument());
    });

    test('renders transport data', async () => {
        (global.fetch as jest.Mock).mockResolvedValueOnce({
            ok: true,
            json: async () => ({ data: [{ id: 1, tname: 'FastTruck', tnickname: 'FT', city: 'Mumbai', state: 'MH', hname: 'Raj', mobile: '9876543210' }] }),
        });
        render(<ViewTransportPage />);
        await waitFor(() => expect(screen.getByText('FastTruck')).toBeInTheDocument());
    });
});
