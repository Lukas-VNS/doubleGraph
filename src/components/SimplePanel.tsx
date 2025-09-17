import React, { useRef, useEffect } from 'react';
import { Field, PanelProps } from '@grafana/data';
import { SimpleOptions } from 'types';
import { css, cx } from '@emotion/css';
import { useStyles2, useTheme2 } from '@grafana/ui';
import { PanelDataErrorView } from '@grafana/runtime';
import uPlot from 'uplot';

interface Props extends PanelProps<SimpleOptions> {}

const getStyles = (width: number, height: number) => {
  return {
    wrapper: css`
      font-family: Open Sans;
      position: relative;
      width: ${width}px;
      height: ${height}px;
    `,
  };
};

export const SimplePanel: React.FC<Props> = ({ options, data, width, height, fieldConfig, id }) => {
  const theme = useTheme2();
  const styles = useStyles2(() => getStyles(width, height));

  if (data.series.length === 0) {
    return <PanelDataErrorView fieldConfig={fieldConfig} panelId={id} data={data} needsStringField />;
  }

  const topPlotRef = useRef(null);
  const bottomPlotRef = useRef(null);

  const topSeries = data.series.filter((num,index) => index % 2 === 0);
  const bottomSeries = data.series.filter((num,index) => index % 2 === 1);

  // assuming seperate lines on the 2 graphs per seperate tables
  // const table1 = data.series[0];
  // const table2 = data.series[1];

  // Function to normalize time values to epoch seconds for uPlot
// Assumes input is numeric array (Grafana time fields are typically epoch ms, but handles s/ns too)
// Uses magnitude of first value to detect scale
const normalizeTimeToSeconds = (timeArr: Float64Array): Float64Array => {
  if (timeArr.length === 0) {
    return new Float64Array(0);
  }

  const sample = Math.abs(timeArr[0]); // Absolute to handle negatives (rare for timestamps)
  let divisor = 1;

  // Detect scale based on magnitude (rough checks for common epochs)
  // Current epoch ~1.7e9 s, ~1.7e12 ms, ~1.7e18 ns
  if (sample > 1e15 && sample < 1e19) {
    divisor = 1e9; // Likely nanoseconds
  } else if (sample > 1e11 && sample < 1e14) {
    divisor = 1000; // Likely milliseconds
  } else if (sample > 1e6 && sample < 1e11) {
    divisor = 1; // Likely seconds
  }
  // Else: assume seconds (or invalid, but proceed)

  const normalized = timeArr.map(t => t / divisor);
  return new Float64Array(normalized);
};

  // assumes all values from all series share the same time array because there is only one time axis shared for all lines
  const timeFields = topSeries[0].fields.find((field) => field.name === 'Time' || field.name === 'time');
  const originalTimeValues = new Float64Array(timeFields?.values ?? []);
  
  // converting timestamps from miliseconds to seconds so that uplot can use the timestamps correctly
  // grafana uses Unix timestamps in milliseconds since epoch
  // uplot uses Unix timestamps in seconds since epoch
  const timeValues = normalizeTimeToSeconds(originalTimeValues);

  console.log(new Date(timeValues[0] * 1000).toISOString());
  console.log(new Date(timeValues[0]).toISOString());
  console.log(timeValues[0]);
  console.log(originalTimeValues[0]);
  console.log(data.series);

  // transform table data into usable arrays for uplot

  // assumes both sets of data are using the same time range and amount of time data points
  // const line1Fields = table1.fields.find((field) => field.name === 'Value');
  // const line2Fields = table2.fields.find((field) => field.name === 'Value');

  const topValueFields = topSeries.map((series) => {
    const fields = series.fields.find((field) => {
      if (field.name === 'Value') {
        return field;
      } else {
        return undefined;
      }
    });
    return fields;
  });
  const bottomValueFields = bottomSeries.map((series) => {
    const fields = series.fields.find((field) => field.name === 'Value');
    return fields;
  });

  // converting Fields object into arrays for easier use
  
  // const line1Values = new Float64Array(line1Fields?.values ?? []);
  // const line2Values = new Float64Array(line2Fields?.values ?? []);

  const topLinesValues = topValueFields.map((valueField) => {
    const values = new Float64Array(valueField?.values ?? []);
    return values;
  });
  const bottomLinesValues = bottomValueFields.map((valueField) => {
    const values = new Float64Array(valueField?.values ?? []);
    return values;
  });
  const bottomLinesValuesInverted = bottomLinesValues.map((line) => {
    const values = line.map((num) => num * -1);
    return values;
  });
  // console.log(topLinesValues);
  // console.log(bottomLinesValues);
  // console.log(bottomLinesValuesInverted);

  // const originalTimeValues = [1609459200000, 1609462800000, 1609466400000, 1609470000000, 1609473600000];
  // const line1Values = [10, 20, 15, 25, null];
  // const line2Values = [40, 50, 45, 55, 60];
  // key to flipping graph upside down
  // const line2ValuesInverted = line2Values.map((num: number | null) => num ? num * -1 : 0);

  // const extraTopValues = [20, 10, 25, 35, 45];
  // const extraBottomValues = [20, 38, null, 25, 30];
  // const extraBottomValuesInverted = extraBottomValues.map((num: number | null) => num ? num * -1 : 0);
  
  const individualLinesTopYMax = topLinesValues.map((line) => Math.max(...line));
  const topYMax = Math.max(...individualLinesTopYMax);
  const individualLinesBottomYMax = bottomLinesValues.map((line) => Math.max(...line));
  const bottomYMax = Math.max(...individualLinesBottomYMax);

  // const topYMax = Math.max(
  //   line1Values.length > 0 ? Math.max(...line1Values) : 0,
  //   extraTopValues.length > 0 ? Math.max(...extraTopValues) : 0
  // );
  // const bottomYMax = Math.max(
  //   line2Values.length > 0 ? Math.max(...line2Values) : 0,
  //   extraBottomValuesInverted.length > 0 ? Math.max(...extraBottomValuesInverted) : 0
  // );

  const colorsRGBA = [
    'rgba(0, 255, 0, 0.3)', // green
    'rgba(255, 0, 0, 0.3)', // red
    'rgba(0, 0, 255, 0.3)', // blue
    'rgba(255, 255, 0, 0.3)', // yellow
    'rgba(255, 0, 255, 0.3)', // magenta
    'rgba(0, 255, 255, 0.3)', // cyan
    'rgba(255, 165, 0, 0.3)', // orange
    'rgba(128, 0, 128, 0.3)', // purple
  ];

  const getColorIndex = (i: number, isEven: boolean) => {
    if (isEven) {
      return ((i % (colorsRGBA.length / 2 - 1)) * 2) % colorsRGBA.length;
    } else {
      return (((i % (colorsRGBA.length / 2 - 1)) * 2) + 1) % colorsRGBA.length;
    }
  };

  const topSeriesOptions = [];
  for (let i = 0; i < topLinesValues.length; i++) {
    const color_index = getColorIndex(i,true);
    topSeriesOptions.push(
      {
        stroke: colorsRGBA[color_index],
        fill: colorsRGBA[color_index],
      }
    );
  }
  const bottomSeriesOptions = [];
  for (let i = 0; i < bottomLinesValues.length; i++) {
    const color_index = getColorIndex(i,false);
    bottomSeriesOptions.push(
      {
        stroke: colorsRGBA[color_index],
        fill: colorsRGBA[color_index],
      }
    );
  }

  const commonPlotOptions = {
    height: (height * .85) / 2,
    legend: {
      show: false, // to hide the legend
    }
  };

  const topLabel = options.topYLabel || "TOP";
  const bottomLabel = options.bottomYLabel || "BOTTOM";

  const topPlotOptions = {
    width: width * 0.97,
    ...commonPlotOptions,
    scales: {
      x: { time: true },
      y: { auto: false, min: 0, max: topYMax},
    },
    axes: [
      {
        // X-axis
        show: false,
      },
      {
        // Y-axis
        stroke: 'white',
        ticks: { stroke: 'white' },
        label: topLabel
      },
    ],
    series: [
      {}, // x-axis (time)
      ...topSeriesOptions,
    ],
  }

  const bottomPlotOptions = {
    width,
    ...commonPlotOptions,
    scales: {
      x: { time: true },
      y: { auto: false, min: -bottomYMax, max: 0 },
    },
    axes: [
      {
        // X-axis
        stroke: 'white',
        ticks: { stroke: 'white' },
      },
      {
        // Y-axis with inverted labels to show original positive values
        stroke: 'white',
        ticks: { stroke: 'white' },
        label: bottomLabel,
        // this part makes the inverted line graph show its true values 
        // u: uPlot is the uplot instance itself not used for our needs now but is needed to match values callback signature
        // vals: number[] is the raw tick mark values in an array which we utilize to invert back the data
        values: (u: uPlot, vals: number[]) => vals.map((num: number) => num * -1),
      },
    ],
    series: [
      {}, // x-axis (time)
      ...bottomSeriesOptions,
    ],
  };

  useEffect(() => {
    // safety checks to make sure there is time values to plot and uplot reference is pointing to something NOT null and NOT undefined
    if (data.series.length === 0 || timeValues.length === 0 || !topPlotRef.current || !bottomPlotRef.current) {
      return
    }

    // crafting 2 arrays in tandem for creating the line graph
    const topData = [timeValues, ...topLinesValues];
    const topPlot = new uPlot(topPlotOptions, topData, topPlotRef.current);

    const bottomData = [timeValues, ...bottomLinesValuesInverted];
    const bottomPlot = new uPlot(bottomPlotOptions, bottomData, bottomPlotRef.current);

    // this callback runs on only before re-running the effect and on component unmount
    // this is to avoid duplicate behavior and memory leaks
    return () => {
      topPlot.destroy();
      bottomPlot.destroy();
    }

  },[data.series.length, timeValues, width, height]);

  // Custom legend styles (inline for simplicity; could use emotion/css if preferred)
  const legendStyle = {
    height: height * 0.15,
    display: 'flex', // keeps items side by side
    color: 'white', // Match your axis color; use theme.textColor.primary if preferred
    gap: '20px', // Space between legend items
  };

  const lineStyle = {
    width: '12px', // width of legend colored line
    height: '5px', // hieght of legend colored line
    marginRight: '5px', // space in between marker and word label
  };

  return (
    <div className={cx( styles.wrapper )}>
      <div ref={topPlotRef}/>
      <div ref={bottomPlotRef}/>
      <div style={legendStyle}>
        {topSeries.map((series, i) => (
          <span key={`top-${i}`} style={{ display: 'flex', alignItems: 'center' }}>
            <span style={{ ...lineStyle, backgroundColor: colorsRGBA[getColorIndex(i,true)] }}></span>
            {series.name || `Top Line ${i + 1}`}
          </span>
        ))}
        {bottomSeries.map((series, i) => (
          <span key={`bottom-${i}`} style={{ display: 'flex', alignItems: 'center' }}>
            <span style={{ ...lineStyle, backgroundColor: colorsRGBA[getColorIndex(i,false)] }}></span>
            {series.name || `Bottom Line ${i + 1}`}
          </span>
        ))}
      </div>
    </div>
  );
};
