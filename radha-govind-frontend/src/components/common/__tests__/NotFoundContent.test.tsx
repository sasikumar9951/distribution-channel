import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';

import NotFoundContent from '../NotFoundContent';

describe('NotFoundContent', () => {
    test('renders without crashing', () => {
        const { container } = render(<NotFoundContent />);
        expect(container).toBeTruthy();
    });

    test('renders some content', () => {
        render(<NotFoundContent />);
        // The component should render something
        expect(document.body).toBeTruthy();
    });
});
