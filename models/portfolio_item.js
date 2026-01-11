'use strict';
const { Model, DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  class PortfolioItem extends Model {}
  PortfolioItem.init({
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    user_id: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    post_id: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    category_name: {
      type: DataTypes.STRING,
      allowNull: true,
      defaultValue: 'General'
    },
    order_index: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0
    }
  }, {
    sequelize,
    modelName: 'PortfolioItem',
    tableName: 'portfolio_items',
    underscored: true,
    timestamps: true
  });
  return PortfolioItem;
};
