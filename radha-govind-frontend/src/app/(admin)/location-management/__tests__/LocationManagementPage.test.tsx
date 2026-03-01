import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';

jest.mock('@/components/common/PageBreadCrumb', () => ({
    __esModule: true, default: ({ pageTitle }: any) => <h2>{pageTitle}</h2>,
}));
jest.mock('@/components/common/ComponentCard', () => ({
    __esModule: true, default: ({ title, children }: any) => <div><h3>{title}</h3>{children}</div>,
}));
jest.mock('@/components/ui/button/Button', () => ({
    __esModule: true, default: ({ children, onClick, disabled }: any) => (
        <button onClick={onClick} disabled={disabled}>{children}</button>
    ),
}));
jest.mock('@/icons', () => ({
    PlusIcon: () => <span>+</span>,
    TrashBinIcon: () => <span>🗑</span>,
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

import LocationManagementPage from '../page';

beforeEach(() => {
    window.alert = jest.fn();
    global.fetch = jest.fn().mockResolvedValue({
        ok: true, json: async () => ({ data: [] }),
    }) as jest.Mock;
});

describe('Location Management Page', () => {
    test('renders Location Management title', async () => {
        render(<LocationManagementPage />);
        await waitFor(() => expect(screen.getByText('Location Management')).toBeInTheDocument());
    });

    test('renders Add Location button', async () => {
        render(<LocationManagementPage />);
        await waitFor(() => expect(screen.getAllByText(/Add Location/).length).toBeGreaterThan(0));
    });

    test('renders Plant / Locations List card', async () => {
        render(<LocationManagementPage />);
        await waitFor(() => expect(screen.getByText('Plant / Locations List')).toBeInTheDocument());
    });

    test('renders table headers', async () => {
        render(<LocationManagementPage />);
        await waitFor(() => {
            expect(screen.getByText('Name')).toBeInTheDocument();
            expect(screen.getByText('Party')).toBeInTheDocument();
            expect(screen.getByText('Location')).toBeInTheDocument();
        });
    });

    test('shows loading state', () => {
        global.fetch = jest.fn().mockReturnValue(new Promise(() => { })) as jest.Mock;
        render(<LocationManagementPage />);
        expect(screen.getByText('Loading...')).toBeInTheDocument();
    });
});
