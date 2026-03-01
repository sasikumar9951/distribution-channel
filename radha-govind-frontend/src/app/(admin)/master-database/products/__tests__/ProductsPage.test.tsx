import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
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
jest.mock('@/components/ui/button/Button', () => ({
    __esModule: true, default: ({ children, onClick, disabled, type, size, variant, startIcon }: any) => (
        <button onClick={onClick} disabled={disabled} type={type || 'button'}>{children}</button>
    ),
}));
jest.mock('@/icons', () => ({
    PlusIcon: () => <span>+</span>,
    TrashBinIcon: () => <span>🗑</span>,
    DownloadIcon: () => <span>⬇</span>,
}));
jest.mock('@/components/ui/modal', () => ({
    Modal: ({ isOpen, children }: any) => isOpen ? <div data-testid="modal">{children}</div> : null,
}));
jest.mock('@/components/form/Label', () => ({
    __esModule: true, default: ({ children }: any) => <label>{children}</label>,
}));
jest.mock('@/components/form/input/InputField', () => ({
    __esModule: true, default: (props: any) => <input {...props} />,
}));

import ProductsPage from '../page';

beforeEach(() => {
    window.confirm = jest.fn().mockReturnValue(true);
    window.alert = jest.fn();
    global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ data: [], totalPages: 1, totalCount: 0 }),
    }) as jest.Mock;
});

describe('Products Page', () => {
    test('renders Product Master Data breadcrumb', async () => {
        render(<ProductsPage />);
        await waitFor(() => expect(screen.getByText('Product Master Data')).toBeInTheDocument());
    });

    test('renders Product Management card', async () => {
        render(<ProductsPage />);
        await waitFor(() => expect(screen.getByText('Product Management')).toBeInTheDocument());
    });

    test('shows empty state when no products', async () => {
        render(<ProductsPage />);
        await waitFor(() => expect(screen.getByText('No products found')).toBeInTheDocument());
    });

    test('renders Add Product button', async () => {
        render(<ProductsPage />);
        await waitFor(() => expect(screen.getByText('Add Product')).toBeInTheDocument());
    });

    test('renders Export to Excel button', async () => {
        render(<ProductsPage />);
        await waitFor(() => expect(screen.getByText('Export to Excel')).toBeInTheDocument());
    });

    test('renders Send Daily Rates button', async () => {
        render(<ProductsPage />);
        await waitFor(() => expect(screen.getByText(/Send Daily Rates/)).toBeInTheDocument());
    });

    test('opens Add Product modal on button click', async () => {
        render(<ProductsPage />);
        await waitFor(() => screen.getAllByText('Add Product'));
        // Click the first 'Add Product' (the button, not the modal heading)
        fireEvent.click(screen.getAllByText('Add Product')[0]);
        await waitFor(() => {
            expect(screen.getByTestId('modal')).toBeInTheDocument();
            // After opening modal, at least 2 elements with 'Add Product' (button + modal h3)
            expect(screen.getAllByText('Add Product').length).toBeGreaterThan(1);
        });
    });

    test('renders products in table when fetch returns data', async () => {
        (global.fetch as jest.Mock).mockResolvedValueOnce({
            ok: true,
            json: async () => ({
                data: [{
                    id: 1, name: 'Product A', famous_name: 'PA',
                    grade: 'Premium', status: 'Active',
                    created_at: new Date().toISOString(),
                    updated_at: new Date().toISOString(),
                }],
                totalPages: 1, totalCount: 1,
            }),
        });
        render(<ProductsPage />);
        await waitFor(() => expect(screen.getByText('Product A')).toBeInTheDocument());
        expect(screen.getByText('PA')).toBeInTheDocument();
    });
});
