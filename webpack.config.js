const fs = require('fs');
const path = require('path');
const webpack = require('webpack');

const dir_js = path.resolve(__dirname, 'react_components');
const dir_build = path.resolve(__dirname, 'build');
const dir_dist = path.resolve(__dirname, 'dist');
const dir_node_modules = path.resolve(__dirname, 'node_modules');

function createSharedConfig(isDevelopment) {
  return {
    entry: path.resolve(dir_js, 'index.js'),
    module: {
      rules: [
        {
          use: 'babel-loader',
          test: dir_js,
          exclude: dir_node_modules,
        },
      ],
    },
    stats: {
      colors: true,
    },
    devtool: 'source-map',
    mode: isDevelopment ? 'development' : 'production',
  };
}

class CopyEsmTypesPlugin {
  apply(compiler) {
    compiler.hooks.thisCompilation.tap('CopyEsmTypesPlugin', (compilation) => {
      compilation.hooks.processAssets.tap(
        {
          name: 'CopyEsmTypesPlugin',
          stage: webpack.Compilation.PROCESS_ASSETS_STAGE_ADDITIONAL,
        },
        () => {
          const dts = fs.readFileSync(
            path.resolve(__dirname, 'index.d.ts'),
            'utf8'
          );
          compilation.emitAsset(
            'react-paginate.d.mts',
            new webpack.sources.RawSource(dts)
          );
        }
      );
    });
  }
}

module.exports = (env, argv) => {
  const isDevelopment =
    argv.mode !== 'production' && process.env.NODE_ENV !== 'production';
  const outputPath = argv.mode === 'production' ? dir_dist : dir_build;

  const umdConfig = {
    ...createSharedConfig(isDevelopment),
    output: {
      path: outputPath,
      library: 'ReactPaginate',
      filename: 'react-paginate.js',
      libraryTarget: 'umd',
      // this to support both browser and Node.
      // https://github.com/riversun/making-library-with-webpack#1-4publish-an-export-default-class-with-the-setting-library-name--class-name
      globalObject: 'this',
    },
    devServer: {
      hot: true,
      contentBase: dir_build,
    },
    externals: [
      {
        react: {
          root: 'React',
          amd: 'react',
          commonjs: 'react',
          commonjs2: 'react',
        },
      },
    ],
    plugins: [isDevelopment && new webpack.HotModuleReplacementPlugin()].filter(
      Boolean
    ),
  };

  if (isDevelopment) {
    return umdConfig;
  }

  const esmConfig = {
    ...createSharedConfig(false),
    experiments: {
      outputModule: true,
    },
    output: {
      path: outputPath,
      filename: 'react-paginate.mjs',
      module: true,
      library: {
        type: 'module',
      },
    },
    externalsType: 'module',
    externals: {
      react: 'react',
    },
    plugins: [new CopyEsmTypesPlugin()],
  };

  return [umdConfig, esmConfig];
};
