import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';

// Mock all heavy components to avoid chain imports
jest.mock('@/components/common/PageBreadCrumb', () => ({ __esModule: true, default: ({ pageTitle }: any) => <h2>{pageTitle}</h2> }));
jest.mock('@/components/form/form-elements/CheckboxComponents', () => ({ __esModule: true, default: () => <div>CheckboxComponents</div> }));
jest.mock('@/components/form/form-elements/DefaultInputs', () => ({ __esModule: true, default: () => <div>DefaultInputs</div> }));
jest.mock('@/components/form/form-elements/DropZone', () => ({ __esModule: true, default: () => <div>DropzoneComponent</div> }));
jest.mock('@/components/form/form-elements/FileInputExample', () => ({ __esModule: true, default: () => <div>FileInputExample</div> }));
jest.mock('@/components/form/form-elements/InputGroup', () => ({ __esModule: true, default: () => <div>InputGroup</div> }));
jest.mock('@/components/form/form-elements/InputStates', () => ({ __esModule: true, default: () => <div>InputStates</div> }));
jest.mock('@/components/form/form-elements/RadioButtons', () => ({ __esModule: true, default: () => <div>RadioButtons</div> }));
jest.mock('@/components/form/form-elements/SelectInputs', () => ({ __esModule: true, default: () => <div>SelectInputs</div> }));
jest.mock('@/components/form/form-elements/TextAreaInput', () => ({ __esModule: true, default: () => <div>TextAreaInput</div> }));
jest.mock('@/components/form/form-elements/ToggleSwitch', () => ({ __esModule: true, default: () => <div>ToggleSwitch</div> }));

import FormElementsPage from '../page';

describe('Form Elements Page', () => {
    test('renders From Elements breadcrumb', () => {
        render(<FormElementsPage />);
        expect(screen.getByText('From Elements')).toBeInTheDocument();
    });

    test('renders DefaultInputs component', () => {
        render(<FormElementsPage />);
        expect(screen.getByText('DefaultInputs')).toBeInTheDocument();
    });

    test('renders CheckboxComponents component', () => {
        render(<FormElementsPage />);
        expect(screen.getByText('CheckboxComponents')).toBeInTheDocument();
    });

    test('renders RadioButtons component', () => {
        render(<FormElementsPage />);
        expect(screen.getByText('RadioButtons')).toBeInTheDocument();
    });
});
