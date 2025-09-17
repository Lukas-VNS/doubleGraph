import { PanelPlugin } from '@grafana/data';
import { SimpleOptions } from './types';
import { SimplePanel } from './components/SimplePanel';

export const plugin = new PanelPlugin<SimpleOptions>(SimplePanel).setPanelOptions((builder) => {
  return builder
    .addTextInput({
      path: 'topYLabel',
      name: 'Top Y Label',
      defaultValue: 'TOP',
    })
    .addTextInput({
      path: 'bottomYLabel',
      name: 'Bottom Y Label',
      defaultValue: 'BOTTOM',
    });
});
