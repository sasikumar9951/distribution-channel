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

import MailMonitoringPage from '../page';

beforeEach(() => {
    global.fetch = jest.fn().mockResolvedValue({
        ok: true, json: async () => ({ data: [] }),
    }) as jest.Mock;
});

describe('Mail Monitoring Page', () => {
    test('renders the page title', () => {
        render(<MailMonitoringPage />);
        expect(screen.getByText('Mail Monitoring')).toBeInTheDocument();
    });

    test('renders filter buttons', async () => {
        render(<MailMonitoringPage />);
        await waitFor(() => {
            expect(screen.getByText('All')).toBeInTheDocument();
            expect(screen.getByText('Pending')).toBeInTheDocument();
            expect(screen.getByText('Active')).toBeInTheDocument();
            expect(screen.getByText('Accepted')).toBeInTheDocument();
            expect(screen.getByText('Rejected')).toBeInTheDocument();
        });
    });

    test('shows no mails message when empty', async () => {
        render(<MailMonitoringPage />);
        await waitFor(() => {
            expect(screen.getByText('No mails found')).toBeInTheDocument();
        });
    });

    test('renders customer replies section', async () => {
        render(<MailMonitoringPage />);
        await waitFor(() => {
            expect(screen.getByText('Customer Replies')).toBeInTheDocument();
        });
    });

    test('renders with mail data', async () => {
        (global.fetch as jest.Mock).mockResolvedValueOnce({
            ok: true,
            json: async () => ({
                data: [{
                    id: 1, from_email: 'test@example.com', from_name: 'Test User',
                    subject: 'Test Subject', status: 'Pending', received_at: new Date().toISOString(), body: 'Hello'
                }]
            }),
        });
        render(<MailMonitoringPage />);
        await waitFor(() => {
            expect(screen.getByText('Test User')).toBeInTheDocument();
        });
    });

    test('clicking filter changes active filter', async () => {
        render(<MailMonitoringPage />);
        await waitFor(() => screen.getByText('All'));
        fireEvent.click(screen.getByText('Pending'));
        // fetch should be called again for filter
        expect(global.fetch).toHaveBeenCalledTimes(2);
    });
});
