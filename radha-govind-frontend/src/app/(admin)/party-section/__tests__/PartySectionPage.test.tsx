import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';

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
jest.mock('@/components/ui/button/Button', () => ({
    __esModule: true,
    default: ({ children, onClick }: { children?: React.ReactNode; onClick?: () => void }) => <button onClick={onClick}>{children}</button>,
}));
jest.mock('@/icons', () => ({
    PlusIcon: () => <span>+</span>,
}));
jest.mock('@/components/form/Label', () => ({
    __esModule: true,
    default: ({ children }: { children?: React.ReactNode }) => <label>{children}</label>,
}));
jest.mock('@/components/form/input/InputField', () => ({
    __esModule: true,
    default: (props: React.InputHTMLAttributes<HTMLInputElement>) => <input {...props} />,
}));
jest.mock('@/components/ui/modal/index', () => ({
    Modal: ({ isOpen, children }: { isOpen: boolean; children?: React.ReactNode }) =>
        isOpen ? <div data-testid="modal">{children}</div> : null,
}));

import PartySectionPage from '../page';

beforeEach(() => {
    global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ data: [] }),
    }) as jest.Mock;
});

describe('Party Section Page', () => {
    test('renders Party Section title', async () => {
        render(<PartySectionPage />);
        await waitFor(() => {
            expect(screen.getByText('Party Section')).toBeInTheDocument();
        });
    });

    test('shows Add Party button', async () => {
        render(<PartySectionPage />);
        await waitFor(() => {
            expect(screen.getByText('Add Party')).toBeInTheDocument();
        });
    });

    test('shows View All Parties button', async () => {
        render(<PartySectionPage />);
        expect(screen.getByText('View All Parties')).toBeInTheDocument();
    });

    test('shows loading state initially', () => {
        global.fetch = jest.fn().mockReturnValue(new Promise(() => { })) as jest.Mock;
        render(<PartySectionPage />);
        expect(screen.getByText('Loading data...')).toBeInTheDocument();
    });

    test('renders party data when fetched', async () => {
        (global.fetch as jest.Mock).mockResolvedValueOnce({
            ok: true,
            json: async () => ({
                data: [{
                    id: 1, pname: 'Test Party', bname: 'Test Biz', businesstype: 'Retail',
                    partytype: 'Buyer', address: '123 Main St', local: 'Chennai', city: 'Chennai',
                    state: 'TN', pincode: '600001', contactno: '9876543210', hname: 'John',
                    desig: 'Manager', hNo: '01', email: 'test@test.com', msmestatus: 'MSME',
                    items: 'Electronics', group: 'A',
                }],
            }),
        });
        render(<PartySectionPage />);
        await waitFor(() => {
            expect(screen.getByText('Test Party')).toBeInTheDocument();
        });
    });
});
