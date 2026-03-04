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
    __esModule: true, default: ({ children, onClick, disabled }: any) => <button onClick={onClick} disabled={disabled}>{children}</button>,
}));
jest.mock('@/icons', () => ({ TrashBinIcon: () => <span>🗑</span> }));
jest.mock('next/link', () => ({
    __esModule: true, default: ({ href, children }: any) => <a href={href}>{children}</a>,
}));

import SavedRoutesPage from '../page';

beforeEach(() => {
    global.fetch = jest.fn().mockResolvedValue({
        ok: true, json: async () => ({ data: [], totalPages: 1, totalCount: 0 }),
    }) as jest.Mock;
});

describe('Saved Routes Page', () => {
    test('renders Saved Routes title', async () => {
        render(<SavedRoutesPage />);
        await waitFor(() => expect(screen.getByText('Saved Routes')).toBeInTheDocument());
    });

    test('shows empty state when no routes', async () => {
        render(<SavedRoutesPage />);
        await waitFor(() => expect(screen.getByText('No saved routes found.')).toBeInTheDocument());
    });

    test('renders route data', async () => {
        (global.fetch as jest.Mock).mockResolvedValueOnce({
            ok: true,
            json: async () => ({
                data: [{ id: 1, origin: 'Chennai', destination: 'Mumbai', distance: '1200 km', duration: '18 hrs', cost: '15000', is_public: true, created_at: new Date().toISOString() }],
                totalPages: 1, totalCount: 1,
            }),
        });
        render(<SavedRoutesPage />);
        await waitFor(() => {
            expect(screen.getByText('Chennai')).toBeInTheDocument();
            expect(screen.getByText('Mumbai')).toBeInTheDocument();
        });
    });

    test('shows loading state', () => {
        global.fetch = jest.fn().mockReturnValue(new Promise(() => { })) as jest.Mock;
        render(<SavedRoutesPage />);
        expect(screen.getByText('Loading routes...')).toBeInTheDocument();
    });
});
