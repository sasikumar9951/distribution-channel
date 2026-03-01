import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';

jest.mock('@/components/common/PageBreadCrumb', () => ({ __esModule: true, default: ({ pageTitle }: any) => <h2>{pageTitle}</h2> }));
jest.mock('@/components/common/ComponentCard', () => ({ __esModule: true, default: ({ title, children }: any) => <div><h3>{title}</h3>{children}</div> }));
jest.mock('@/components/ui/button/Button', () => ({ __esModule: true, default: ({ children, onClick, disabled }: any) => <button onClick={onClick} disabled={disabled}>{children}</button> }));
jest.mock('@/components/form/input/InputField', () => ({ __esModule: true, default: (props: any) => <input {...props} /> }));
jest.mock('@/components/common/ListSearch', () => ({ __esModule: true, default: ({ value, onChange, placeholder }: any) => <input value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} /> }));
jest.mock('@/icons', () => ({ TrashBinIcon: () => <span>🗑</span>, PencilIcon: () => <span>✏</span>, CheckLineIcon: () => <span>✓</span>, CloseLineIcon: () => <span>✗</span> }));

import ViewLocationPage from '../page';

const mockPlants = [{ id: 1, name: 'Plant A', party: 'Party X', gstNo: 'GST01', location: 'Chennai', address: '123 Street', 'Handler Name': 'John', 'Handler Mobile': '9999', 'Handler E-Mail': 'john@x.com' }];

beforeEach(() => {
    window.alert = jest.fn();
    window.confirm = jest.fn().mockReturnValue(true);
    global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ data: mockPlants, totalCount: 1 }) }) as jest.Mock;
});

describe('View Location Page', () => {
    test('shows loading state', () => {
        global.fetch = jest.fn().mockReturnValue(new Promise(() => { })) as jest.Mock;
        render(<ViewLocationPage />);
        expect(screen.getByText('Loading data...')).toBeInTheDocument();
    });

    test('renders Location (Plant List) breadcrumb', async () => {
        render(<ViewLocationPage />);
        await waitFor(() => expect(screen.getByText('Location (Plant List)')).toBeInTheDocument());
    });

    test('renders All Plants card', async () => {
        render(<ViewLocationPage />);
        await waitFor(() => expect(screen.getByText('All Plants')).toBeInTheDocument());
    });

    test('renders plant data rows', async () => {
        render(<ViewLocationPage />);
        await waitFor(() => expect(screen.getByText('Plant A')).toBeInTheDocument());
        expect(screen.getByText('Party X')).toBeInTheDocument();
        expect(screen.getByText('Chennai')).toBeInTheDocument();
    });

    test('renders table headers', async () => {
        render(<ViewLocationPage />);
        await waitFor(() => {
            expect(screen.getByText('Plant Name')).toBeInTheDocument();
            expect(screen.getByText('Handler')).toBeInTheDocument();
        });
    });

    test('shows empty state when no plants', async () => {
        global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ data: [], totalCount: 0 }) }) as jest.Mock;
        render(<ViewLocationPage />);
        await waitFor(() => expect(screen.getByText('No plants found')).toBeInTheDocument());
    });

    test('renders search box', async () => {
        render(<ViewLocationPage />);
        await waitFor(() => expect(screen.getByPlaceholderText('Search plants by name, party, or location')).toBeInTheDocument());
    });

    test('renders Previous button', async () => {
        render(<ViewLocationPage />);
        await waitFor(() => expect(screen.getByText('Previous')).toBeInTheDocument());
    });
});
