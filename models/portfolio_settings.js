'use strict';
const { Model, DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  class PortfolioSettings extends Model {}
  PortfolioSettings.init({
    user_id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      allowNull: false
    },
    custom_background_path: {
      type: DataTypes.STRING,
      allowNull: true
    },
    theme_color: {
      type: DataTypes.STRING,
      allowNull: true,
      defaultValue: '#818cf8'
    },
    bgm_post_id: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    title: {
      type: DataTypes.STRING,
      allowNull: true
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true
    }
  }, {
    sequelize,
    modelName: 'PortfolioSettings',
    tableName: 'portfolio_settings',
    underscored: true,
    timestamps: true
  });
  return PortfolioSettings;
};
