import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';

// Mock all dependencies
jest.mock('@/components/common/PageBreadCrumb', () => ({
    __esModule: true,
    default: ({ pageTitle }: { pageTitle: string }) => <h2>{pageTitle}</h2>,
}));
jest.mock('@/components/common/ComponentCard', () => ({
    __esModule: true,
    default: ({ title, children }: { title: string; children?: React.ReactNode }) => <div><h3>{title}</h3>{children}</div>,
}));
jest.mock('@/components/ui/loader/Loader', () => ({
    __esModule: true,
    default: () => <div data-testid="loader">Loading...</div>,
}));
jest.mock('@/components/common/ListSearch', () => ({
    __esModule: true,
    default: ({ onChange }: { onChange: (v: string) => void }) => <input onChange={e => onChange(e.target.value)} placeholder="Search" />,
}));
jest.mock('@/components/form/Select', () => ({
    __esModule: true,
    default: ({ children }: { children?: React.ReactNode }) => <select>{children}</select>,
}));
jest.mock('@/components/form/Label', () => ({
    __esModule: true,
    default: ({ children }: { children?: React.ReactNode }) => <label>{children}</label>,
}));
jest.mock('@/components/ui/button/Button', () => ({
    __esModule: true,
    default: ({ children, onClick }: { children?: React.ReactNode; onClick?: () => void }) => <button onClick={onClick}>{children}</button>,
}));

// Transport Management Page (the "Freight Management" page at transport-management/page.tsx)
import FreightManagementPage from '../page';

beforeEach(() => {
    global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ data: [], pagination: { pages: 1 } }),
    }) as jest.Mock;
});

afterEach(() => {
    jest.restoreAllMocks();
});

describe('Transport Management Page (Freight Management)', () => {
    test('renders the page title', async () => {
        render(<FreightManagementPage />);
        await waitFor(() => {
            expect(screen.getByText('Freight Management')).toBeInTheDocument();
        });
    });

    test('shows loading state initially', () => {
        global.fetch = jest.fn().mockReturnValue(new Promise(() => { })) as jest.Mock;
        render(<FreightManagementPage />);
        expect(screen.getByTestId('loader')).toBeInTheDocument();
    });

    test('shows stats cards', async () => {
        render(<FreightManagementPage />);
        await waitFor(() => {
            expect(screen.getByText('Active Shipments')).toBeInTheDocument();
            // 'Delivered' appears multiple times (card title, stat, dropdown option)
            expect(screen.getAllByText('Delivered').length).toBeGreaterThan(0);
        });
    });

    test('shows empty message when no orders', async () => {
        render(<FreightManagementPage />);
        await waitFor(() => {
            expect(screen.getByText(/No shipments match/i)).toBeInTheDocument();
        });
    });

    test('renders with order data', async () => {
        global.fetch = jest.fn().mockResolvedValue({
            ok: true,
            json: async () => ({
                data: [{
                    id: 1, order_date: '2024-01-01', source_party: 'Party A',
                    destination_party: 'Party B', product_name: 'Items', quantity: 10,
                    cost: '500', status: 'PENDING', carrier_name: 'Carrier',
                    carrier_phone: '1234567890', estimated_delivery: '2024-01-10',
                }],
                pagination: { pages: 2 },
            }),
        }) as jest.Mock;
        render(<FreightManagementPage />);
        await waitFor(() => {
            expect(screen.getByText('Items')).toBeInTheDocument();
        });
    });
});
