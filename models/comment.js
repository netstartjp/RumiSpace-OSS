const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Comment = sequelize.define('Comment', {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    post_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: 'posts', // 'posts'テーブルを参照
        key: 'id',
      },
    },
    user_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: 'users', // 'users'テーブルを参照
        key: 'id',
      },
    },
    parent_comment_id: {
      type: DataTypes.INTEGER,
      allowNull: true, // 親コメントがない場合はNULL
      references: {
        model: 'comments', // 'comments'テーブル自身を参照
        key: 'id',
      },
    },
    content: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    ip_address: {
      type: DataTypes.STRING,
      allowNull: true,
    },
  }, {
    tableName: 'comments',
    timestamps: true,
  });

  return Comment;
};
