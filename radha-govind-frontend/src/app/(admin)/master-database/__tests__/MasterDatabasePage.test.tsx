import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';

jest.mock('next/link', () => ({
    __esModule: true,
    default: ({ href, children }: any) => <a href={href}>{children}</a>,
}));
jest.mock('@/components/common/ComponentCard', () => ({
    __esModule: true,
    default: ({ title, children }: any) => <div><h3>{title}</h3>{children}</div>,
}));
jest.mock('@/components/ui/button/Button', () => ({
    __esModule: true,
    default: ({ children, onClick, disabled }: any) => (
        <button onClick={onClick} disabled={disabled}>{children}</button>
    ),
}));

import MasterDatabasePage from '../page';

beforeEach(() => {
    window.alert = jest.fn();
    window.confirm = jest.fn().mockReturnValue(true);
    global.fetch = jest.fn().mockResolvedValue({
        ok: true, json: async () => ({}),
    }) as jest.Mock;
});

describe('Master Database Page', () => {
    test('renders Master Database Management heading', () => {
        render(<MasterDatabasePage />);
        expect(screen.getByText('Master Database Management')).toBeInTheDocument();
    });

    test('renders Export Data section', () => {
        render(<MasterDatabasePage />);
        expect(screen.getByText('Export Data (CSV)')).toBeInTheDocument();
    });

    test('renders Bulk Data Import section', () => {
        render(<MasterDatabasePage />);
        expect(screen.getByText('Bulk Data Import (Excel/CSV)')).toBeInTheDocument();
    });

    test('renders Product Master Database section', () => {
        render(<MasterDatabasePage />);
        expect(screen.getByText('Product Master Database')).toBeInTheDocument();
    });

    test('renders all 4 download buttons', () => {
        render(<MasterDatabasePage />);
        // Use getAllByText to handle multiple matches (buttons + dropdown options)
        expect(screen.getAllByText(/Freight List/).length).toBeGreaterThan(0);
        expect(screen.getAllByText(/Party List/).length).toBeGreaterThan(0);
        expect(screen.getAllByText(/Plant List/).length).toBeGreaterThan(0);
        expect(screen.getAllByText(/Transport List/).length).toBeGreaterThan(0);
    });

    test('renders Manage Products link', () => {
        render(<MasterDatabasePage />);
        expect(screen.getByText(/Manage Products/)).toBeInTheDocument();
    });

    test('renders Start Upload button', () => {
        render(<MasterDatabasePage />);
        expect(screen.getByText('Start Upload')).toBeInTheDocument();
    });
});
