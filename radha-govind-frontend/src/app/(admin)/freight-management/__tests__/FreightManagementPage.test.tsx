import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';

jest.mock('@/components/common/PageBreadCrumb', () => ({ __esModule: true, default: ({ pageTitle }: any) => <h2>{pageTitle}</h2> }));
jest.mock('@/components/common/ComponentCard', () => ({ __esModule: true, default: ({ title, children }: any) => <div><h3>{title}</h3>{children}</div> }));
jest.mock('@/components/ui/loader/Loader', () => ({ __esModule: true, default: () => <div data-testid="loader">Loading...</div> }));
jest.mock('@/components/ui/button/Button', () => ({ __esModule: true, default: ({ children, onClick, disabled }: any) => <button onClick={onClick} disabled={disabled}>{children}</button> }));
jest.mock('@/components/form/Label', () => ({ __esModule: true, default: ({ children }: any) => <label>{children}</label> }));
jest.mock('@/components/form/input/InputField', () => ({ __esModule: true, default: (props: any) => <input {...props} /> }));
jest.mock('@/components/ui/modal/index', () => ({ __esModule: true, default: ({ isOpen, children }: any) => isOpen ? <div data-testid="modal">{children}</div> : null }));
jest.mock('@/icons', () => ({ PlusIcon: () => <span>+</span> }));

import FreightManagementPage from '../page';

beforeEach(() => {
    window.alert = jest.fn();
    global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ data: [] }) }) as jest.Mock;
});

describe('Freight Management Page', () => {
    test('renders loading state initially', () => {
        global.fetch = jest.fn().mockReturnValue(new Promise(() => { })) as jest.Mock;
        render(<FreightManagementPage />);
        expect(screen.getByTestId('loader')).toBeInTheDocument();
    });

    test('renders Freight Management breadcrumb', async () => {
        render(<FreightManagementPage />);
        await waitFor(() => expect(screen.getByText('Freight Management')).toBeInTheDocument());
    });

    test('renders Add Freight Record form section', async () => {
        render(<FreightManagementPage />);
        await waitFor(() => expect(screen.getByText('Add Freight Record')).toBeInTheDocument());
    });

    test('renders Recent Freight Records section', async () => {
        render(<FreightManagementPage />);
        await waitFor(() => expect(screen.getByText('Recent Freight Records')).toBeInTheDocument());
    });

    test('renders Save Freight button', async () => {
        render(<FreightManagementPage />);
        await waitFor(() => expect(screen.getByText('Save Freight')).toBeInTheDocument());
    });

    test('shows no records message when empty', async () => {
        render(<FreightManagementPage />);
        await waitFor(() => expect(screen.getByText('No freight records yet')).toBeInTheDocument());
    });

    test('renders freight data when available', async () => {
        (global.fetch as jest.Mock).mockResolvedValueOnce({
            ok: true, json: async () => ({ data: [{ id: 1, fDate: new Date().toISOString(), fromParty: 'Sender', toParty: 'Receiver', transportName: 'FastTruck', items: 'Steel', itemsQty: '10', pmt: 5000 }] }),
        });
        render(<FreightManagementPage />);
        await waitFor(() => expect(screen.getByText('Sender')).toBeInTheDocument());
    });
});
