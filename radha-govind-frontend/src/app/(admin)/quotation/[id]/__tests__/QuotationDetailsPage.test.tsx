import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';

jest.mock('next/navigation', () => ({ useParams: () => ({ id: '10' }) }));
jest.mock('@/components/common/PageBreadCrumb', () => ({ __esModule: true, default: ({ pageTitle }: any) => <h2>{pageTitle}</h2> }));
jest.mock('@/components/common/ComponentCard', () => ({ __esModule: true, default: ({ title, children }: any) => <div><h3>{title}</h3>{children}</div> }));
jest.mock('@/components/ui/loader/Loader', () => ({ __esModule: true, default: () => <div data-testid="loader">Loading...</div> }));
jest.mock('@/components/ui/button/Button', () => ({ __esModule: true, default: ({ children, onClick, disabled }: any) => <button onClick={onClick} disabled={disabled}>{children}</button> }));

import QuotationDetailsPage from '../page';

const mockQuotation = { id: 10, subject: 'Test Quotation', status: 'Sent', from_email: 'admin@test.com', body: '<p>Body</p>', created_at: new Date().toISOString() };
const mockDetails = { recipients: [{ id: 1, recipient_name: 'Alice', recipient_email: 'alice@test.com', recipient_phone: '9999' }], feedback: [{ id: 1, recipient_id: 1, feedback_type: 'Quote Accepted', feedback_rating: 4, received_at: new Date().toISOString() }] };

beforeEach(() => {
    global.fetch = jest.fn()
        .mockResolvedValueOnce({ ok: true, json: async () => ({ quotation: mockQuotation }) })
        .mockResolvedValueOnce({ ok: true, json: async () => mockDetails }) as jest.Mock;
});

describe('Quotation Details Page', () => {
    test('shows loading initially', () => {
        global.fetch = jest.fn().mockReturnValue(new Promise(() => { })) as jest.Mock;
        render(<QuotationDetailsPage />);
        expect(screen.getByTestId('loader')).toBeInTheDocument();
    });

    test('renders Quotation Details breadcrumb', async () => {
        render(<QuotationDetailsPage />);
        await waitFor(() => expect(screen.getAllByText('Quotation Details').length).toBeGreaterThan(0));
    });

    test('renders Quotation Information card', async () => {
        render(<QuotationDetailsPage />);
        await waitFor(() => expect(screen.getByText(/Quotation Information/)).toBeInTheDocument());
    });

    test('renders quotation subject', async () => {
        render(<QuotationDetailsPage />);
        await waitFor(() => expect(screen.getByText('Test Quotation')).toBeInTheDocument());
    });

    test('renders Recipients card', async () => {
        render(<QuotationDetailsPage />);
        await waitFor(() => expect(screen.getByText(/Recipients/)).toBeInTheDocument());
    });

    test('renders feedback data', async () => {
        render(<QuotationDetailsPage />);
        await waitFor(() => expect(screen.getByText('alice@test.com')).toBeInTheDocument());
    });

    test('renders Feedback Summary', async () => {
        render(<QuotationDetailsPage />);
        await waitFor(() => expect(screen.getByText(/Feedback Summary/)).toBeInTheDocument());
    });

    test('shows error on failed fetch', async () => {
        global.fetch = jest.fn().mockResolvedValueOnce({ ok: false, json: async () => ({}) }) as jest.Mock;
        render(<QuotationDetailsPage />);
        await waitFor(() => expect(screen.getByText('Failed to fetch quotation')).toBeInTheDocument());
    });

    test('renders Print Report button', async () => {
        render(<QuotationDetailsPage />);
        await waitFor(() => expect(screen.getByText(/Print Report/)).toBeInTheDocument());
    });

    test('renders Back to List button', async () => {
        render(<QuotationDetailsPage />);
        await waitFor(() => expect(screen.getByText(/Back to List/)).toBeInTheDocument());
    });
});
